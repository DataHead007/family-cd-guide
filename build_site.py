#!/usr/bin/env python3
import html
import json
import re
from pathlib import Path
from cd_data_part1 import CDS_PART1
from cd_data_part2 import CDS_PART2
from cd_data_part3 import CDS_PART3
from cd_data_part4 import CDS_PART4
from cd_data_part5 import CDS_PART5

GUIDE_DIR = Path("/Users/zk.he/.gemini/antigravity/scratch/family-cd-guide")
OUT_DIR = GUIDE_DIR / "docs"
OUT_DIR.mkdir(parents=True, exist_ok=True)
LYRICS_MD = GUIDE_DIR / "user_lyrics.md"
CUSTOM_CDS_FILE = GUIDE_DIR / "custom_cds.json"
CUSTOM_LYRICS_FILE = GUIDE_DIR / "custom_lyrics.json"

CDS = list(CDS_PART1 + CDS_PART2 + CDS_PART3 + CDS_PART4 + CDS_PART5)
if CUSTOM_CDS_FILE.exists():
    try:
        _extra_cds = json.loads(CUSTOM_CDS_FILE.read_text(encoding="utf-8"))
        if isinstance(_extra_cds, list):
            CDS.extend(_extra_cds)
    except Exception as _e:
        print(f"Warning: failed to read custom_cds.json: {_e}")

def load_full_lyrics():
    result = {}
    if not LYRICS_MD.exists():
        return result
    md = LYRICS_MD.read_text(encoding="utf-8")
    sections = re.split(r"^## ", md, flags=re.MULTILINE)[1:]
    junk_patterns = (
        re.compile(r"^.*made by cih99.*$", re.IGNORECASE),
        re.compile(r"^无左无右[:：]\s*\d+\s*$"),
        re.compile(r"^By\s+José\s+Antônio/Uirapuru\s*$", re.IGNORECASE),
        re.compile(r"^搁浅\(live04\)\s*$", re.IGNORECASE),
    )
    for idx, sec in enumerate(sections, 7):
        slug = f"cd{idx}"
        parts = re.split(r"^### (\d{2})\. [^\n]+\n", sec, flags=re.MULTILINE)
        # parts = [header, num1, body1, num2, body2, ...]
        for j in range(1, len(parts), 2):
            t_num = parts[j].strip()
            body = parts[j + 1].strip()
            # Drop the leading "> English Title" blockquote line
            body = re.sub(r"^>\s*[^\n]+\n+", "", body).strip()
            if not body or "纯音乐，无歌词" in body:
                continue
            cleaned_lines = []
            for ln in body.splitlines():
                if any(pat.match(ln.strip()) for pat in junk_patterns):
                    continue
                cleaned_lines.append(ln.rstrip())
            text = "\n".join(cleaned_lines).strip()
            text = re.sub(r"\n{3,}", "\n\n", text)
            if text:
                result[(slug, t_num)] = text
    if CUSTOM_LYRICS_FILE.exists():
        try:
            _extra_lyr = json.loads(CUSTOM_LYRICS_FILE.read_text(encoding="utf-8"))
            if isinstance(_extra_lyr, dict):
                for k, v in _extra_lyr.items():
                    if "#" in k and isinstance(v, str) and v.strip():
                        s, n = k.split("#", 1)
                        result[(s.strip(), n.strip())] = v.strip()
        except Exception as _e:
            print(f"Warning: failed to read custom_lyrics.json: {_e}")
    return result

FULL_LYRICS = load_full_lyrics()

COMMON_CSS = """
  :root {
    --bg: #faf8f5;
    --card: #ffffff;
    --text: #1f1f1f;
    --sub: #4d4d52;
    --muted: #828287;
    --border: rgba(0, 0, 0, 0.08);
    --base-size: 17px;
  }
  body.fs-lg { --base-size: 20px; }
  body.fs-xl { --base-size: 23px; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
    font-size: var(--base-size);
    line-height: 1.7;
    -webkit-font-smoothing: antialiased;
    padding-bottom: 52px;
  }
  .topbar {
    position: sticky; top: 0; z-index: 20;
    background: rgba(250, 248, 245, 0.94);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--border);
    padding: 10px 16px;
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
  }
  .nav-back {
    text-decoration: none; color: var(--text); font-size: 15px; font-weight: 600;
    display: inline-flex; align-items: center; gap: 4px;
  }
  .font-switcher {
    display: inline-flex; background: rgba(0,0,0,0.06); padding: 3px; border-radius: 99px; gap: 2px;
  }
  .font-switcher button {
    border: none; background: transparent; padding: 5px 11px; border-radius: 99px;
    font-size: 13px; color: var(--sub); cursor: pointer; font-weight: 500;
  }
  .font-switcher button.active {
    background: #fff; color: var(--text); font-weight: 700;
    box-shadow: 0 1px 4px rgba(0,0,0,0.1);
  }
  .container { max-width: 700px; margin: 0 auto; padding: 18px 16px; }
  .hero {
    border-radius: 20px; padding: 22px 20px; color: #fff;
    box-shadow: 0 10px 28px rgba(0,0,0,0.12);
    margin-bottom: 18px;
  }
  .hero-badge {
    display: inline-block; background: rgba(255,255,255,0.22);
    padding: 3px 11px; border-radius: 99px; font-size: 13px; font-weight: 700;
    letter-spacing: 0.05em; margin-bottom: 10px;
  }
  .hero h1 { margin: 0 0 6px; font-size: 1.38em; line-height: 1.35; }
  .hero-en { font-size: 0.78em; opacity: 0.88; margin-bottom: 10px; }
  .hero-meta { font-size: 0.82em; opacity: 0.94; font-weight: 500; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
  .tag {
    background: rgba(255,255,255,0.2); padding: 3px 10px;
    border-radius: 99px; font-size: 13px; font-weight: 500;
  }
  .intro-card {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 18px; padding: 18px 20px; margin-bottom: 18px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.03);
  }
  .intro-block + .intro-block {
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px dashed rgba(0,0,0,0.09);
  }
  .intro-label {
    font-size: 0.82em; font-weight: 700; color: var(--accent-c, #7b4b2a);
    letter-spacing: 0.04em; margin-bottom: 5px;
  }
  .intro-text { margin: 0; color: var(--text); font-size: 0.95em; line-height: 1.75; }
  .note-card {
    background: #f6efe6; border: 1px solid rgba(123, 75, 42, 0.16);
    border-radius: 16px; padding: 15px 18px; margin-bottom: 20px;
  }
  .note-title {
    font-size: 0.86em; font-weight: 700; color: #7b4b2a; margin-bottom: 6px;
  }
  .note-text {
    margin: 0; font-size: 0.9em; color: #4a3a2c; line-height: 1.7;
  }
  .sec-title {
    font-size: 1.08em; font-weight: 700; margin: 4px 0 12px 4px;
    display: flex; align-items: center; justify-content: space-between;
  }
  .sec-hint { font-size: 13px; font-weight: 400; color: var(--muted); }
  .group-banner {
    margin: 20px 0 10px;
    padding: 8px 14px;
    border-radius: 12px;
    background: rgba(0,0,0,0.045);
    border-left: 4px solid var(--accent-c, #7b4b2a);
    font-size: 0.88em;
    font-weight: 700;
    color: var(--text);
  }
  .track-card {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 16px; padding: 16px 18px; margin-bottom: 13px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.025);
    scroll-margin-top: 74px;
    transition: box-shadow 0.25s ease, border-color 0.25s ease;
  }
  .track-card:target {
    border-color: #c85a32;
    box-shadow: 0 0 0 3px rgba(200, 90, 50, 0.22);
    background: #fffcf7;
  }
  .track-head {
    display: flex; align-items: baseline; gap: 10px;
  }
  .track-num {
    font-size: 1.05em; font-weight: 800; font-variant-numeric: tabular-nums;
    min-width: 28px; flex-shrink: 0;
  }
  .track-cn { font-weight: 700; font-size: 1.05em; flex: 1; line-height: 1.38; }
  .track-dur {
    font-size: 0.78em; color: var(--muted); font-variant-numeric: tabular-nums; flex-shrink: 0;
  }
  .track-en {
    font-size: 0.75em; color: var(--muted); margin: 3px 0 9px 38px; line-height: 1.4;
  }
  .track-desc {
    margin: 0 0 0 38px; color: var(--sub); font-size: 0.93em; line-height: 1.72;
  }
  /* Collapsible lyric guide */
  .lyric-box {
    margin: 11px 0 0 38px;
    border-radius: 12px;
    background: #faf6f1;
    border: 1px solid rgba(0, 0, 0, 0.07);
    overflow: hidden;
  }
  .lyric-box summary {
    list-style: none;
    cursor: pointer;
    padding: 9px 13px;
    font-size: 0.84em;
    font-weight: 700;
    color: var(--accent-c, #8b1e3f);
    display: flex;
    align-items: center;
    justify-content: space-between;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .lyric-box summary::-webkit-details-marker { display: none; }
  .lyric-box summary::after {
    content: "展开 ▾";
    font-size: 0.9em;
    font-weight: 600;
    opacity: 0.85;
  }
  .lyric-box[open] summary::after {
    content: "收起 ▴";
  }
  .lyric-box[open] summary {
    border-bottom: 1px dashed rgba(0, 0, 0, 0.09);
  }
  .lyric-body {
    padding: 12px 14px 14px;
    font-size: 0.88em;
    line-height: 1.68;
    color: #3a3532;
  }
  .lyric-sec-label {
    font-size: 0.86em;
    font-weight: 700;
    color: var(--accent-c, #8b1e3f);
    margin-bottom: 4px;
  }
  .lyric-summary {
    margin: 0 0 11px;
  }
  .quote-item {
    background: #ffffff;
    border-left: 3px solid var(--accent-c, #8b1e3f);
    border-radius: 8px;
    padding: 8px 11px;
    margin-top: 7px;
  }
  .quote-en {
    font-size: 0.9em;
    color: #5c5652;
    font-style: italic;
    line-height: 1.45;
  }
  .quote-cn {
    font-size: 0.96em;
    color: #1f1f1f;
    font-weight: 600;
    margin-top: 2px;
    line-height: 1.5;
  }
  .full-lyric-box {
    background: #f7f8fa;
  }
  .full-lyric-text {
    white-space: pre-wrap;
    word-break: break-word;
    font-size: 0.93em;
    line-height: 1.85;
    color: #2b2b2e;
    margin: 0;
  }
  .footer-nav {
    margin-top: 28px; text-align: center; font-size: 14px; color: var(--muted);
  }
  .footer-nav a {
    display: inline-block; margin-top: 8px; padding: 10px 22px;
    background: #fff; border: 1px solid var(--border); border-radius: 99px;
    color: var(--text); text-decoration: none; font-weight: 600;
  }
  .idx-card {
    display: block; text-decoration: none; color: inherit;
    background: var(--card); border: 1px solid var(--border);
    border-radius: 16px; padding: 16px 18px; margin-bottom: 12px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.03);
    border-left: 6px solid var(--accent-c, #333);
  }
  .idx-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
  .idx-num { font-size: 13px; font-weight: 800; color: var(--accent-c, #333); }
  .idx-meta { font-size: 13px; color: var(--muted); }
  .idx-title { font-size: 1.08em; font-weight: 700; margin-bottom: 4px; }
  .idx-artist { font-size: 0.85em; color: var(--sub); }
  /* Search bar on front page */
  .search-wrap {
    position: relative;
    margin-bottom: 16px;
  }
  .search-input {
    width: 100%;
    padding: 13px 44px 13px 42px;
    border-radius: 14px;
    border: 1.5px solid rgba(0, 0, 0, 0.14);
    background: #ffffff;
    font-size: 0.96em;
    color: var(--text);
    outline: none;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  .search-input:focus {
    border-color: #8c3b2b;
    box-shadow: 0 0 0 3px rgba(140, 59, 43, 0.14);
  }
  .search-icon {
    position: absolute;
    left: 14px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 1em;
    opacity: 0.55;
    pointer-events: none;
  }
  .search-clear {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    border: none;
    background: rgba(0, 0, 0, 0.08);
    color: var(--sub);
    width: 28px;
    height: 28px;
    border-radius: 50%;
    font-size: 15px;
    line-height: 1;
    cursor: pointer;
    display: none;
    align-items: center;
    justify-content: center;
  }
  .search-clear.show { display: inline-flex; }
  .search-status {
    font-size: 0.84em;
    color: var(--muted);
    margin: -6px 4px 12px;
    display: none;
  }
  .search-status.show { display: block; }
  .hit-section-title {
    font-size: 0.88em;
    font-weight: 700;
    color: var(--sub);
    margin: 16px 4px 8px;
  }
  .track-hit {
    display: block;
    text-decoration: none;
    color: inherit;
    background: var(--card);
    border: 1px solid var(--border);
    border-left: 4px solid var(--accent-c, #8c3b2b);
    border-radius: 13px;
    padding: 12px 14px;
    margin-bottom: 9px;
    box-shadow: 0 1px 6px rgba(0,0,0,0.025);
  }
  .track-hit-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 0.78em;
    color: var(--accent-c, #8c3b2b);
    font-weight: 700;
    margin-bottom: 3px;
  }
  .track-hit-title {
    font-size: 0.98em;
    font-weight: 700;
    color: var(--text);
  }
  .track-hit-en {
    font-size: 0.78em;
    color: var(--muted);
    margin-top: 2px;
  }
  .empty-state {
    text-align: center;
    padding: 28px 16px;
    color: var(--muted);
    font-size: 0.92em;
    background: var(--card);
    border-radius: 16px;
    border: 1px dashed rgba(0,0,0,0.12);
    display: none;
  }
  .empty-state.show { display: block; }
"""

FONT_JS = """
<script>
(function(){
  const saved = localStorage.getItem('cd_guide_fs') || 'lg';
  function apply(sz) {
    document.body.classList.remove('fs-lg', 'fs-xl');
    if (sz === 'lg') document.body.classList.add('fs-lg');
    if (sz === 'xl') document.body.classList.add('fs-xl');
    localStorage.setItem('cd_guide_fs', sz);
    document.querySelectorAll('.font-switcher button').forEach(b => {
      b.classList.toggle('active', b.dataset.sz === sz);
    });
  }
  document.querySelectorAll('.font-switcher button').forEach(b => {
    b.addEventListener('click', () => apply(b.dataset.sz));
  });
  apply(saved);
})();
</script>
"""

def render_lyric_html(lyrics, accent_color):
    if not lyrics:
        return ""
    quotes_html = []
    for en_q, cn_q in lyrics.get("quotes", []):
        quotes_html.append(f"""
          <div class="quote-item">
            <div class="quote-en">{html.escape(en_q)}</div>
            <div class="quote-cn">{html.escape(cn_q)}</div>
          </div>""")
    return f"""
          <details class="lyric-box" style="--accent-c:{accent_color}">
            <summary>📖 歌词含义与经典金句</summary>
            <div class="lyric-body">
              <div class="lyric-sec-label">这首歌在唱什么</div>
              <p class="lyric-summary">{html.escape(lyrics['summary'])}</p>
              <div class="lyric-sec-label">边听边认 · 经典金句中英对照</div>
              {"".join(quotes_html)}
            </div>
          </details>"""

def render_full_lyric_html(full_text, accent_color):
    if not full_text:
        return ""
    return f"""
          <details class="lyric-box full-lyric-box" style="--accent-c:{accent_color}">
            <summary>🎵 完整歌词</summary>
            <div class="lyric-body">
              <div class="full-lyric-text">{html.escape(full_text)}</div>
            </div>
          </details>"""

def render_disc_page(cd):
    tags_html = "".join(f'<span class="tag">{html.escape(t)}</span>' for t in cd["tags"])
    extra_html = ""
    if cd.get("extra_note"):
        extra_html = f"""
  <div class="note-card">
    <div class="note-title">{html.escape(cd['extra_note_title'])}</div>
    <p class="note-text">{html.escape(cd['extra_note'])}</p>
  </div>"""

    tracks_html = []
    for item in cd["tracks"]:
        group_banner = None
        lyrics = None
        if len(item) == 5:
            num, cn, en, dur, desc = item
        elif len(item) == 6:
            num, cn, en, dur, desc, group_banner = item
        else:
            num, cn, en, dur, desc, group_banner, lyrics = item
        if group_banner:
            tracks_html.append(f'<div class="group-banner" style="--accent-c:{cd["color"]}">{html.escape(group_banner)}</div>')
        lyric_block = render_lyric_html(lyrics, cd["color"])
        full_lyric_block = render_full_lyric_html(FULL_LYRICS.get((cd["slug"], num)), cd["color"])
        tracks_html.append(f"""
        <div class="track-card" id="track-{num}">
          <div class="track-head">
            <span class="track-num" style="color:{cd['color']}">{num}</span>
            <span class="track-cn">{html.escape(cn)}</span>
            <span class="track-dur">{dur}</span>
          </div>
          <div class="track-en">{html.escape(en)}</div>
          <p class="track-desc">{html.escape(desc)}</p>{lyric_block}{full_lyric_block}
        </div>""")

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{html.escape(cd['num'])} · {html.escape(cd['title_cn'])}</title>
<style>{COMMON_CSS}</style>
</head>
<body>
<div class="topbar">
  <a class="nav-back" href="./index.html">‹ 全部 CD 目录</a>
  <div style="display:flex;align-items:center;gap:6px;">
    <button class="shazam-btn-top" type="button" data-shazam-trigger>🎤 识曲</button>
    <button class="shazam-btn-top" type="button" data-autofollow-trigger>🔄 跟歌</button>
    <div class="font-switcher" aria-label="字体大小">
      <button data-sz="md">标准</button>
      <button data-sz="lg">大字</button>
      <button data-sz="xl">特大</button>
    </div>
  </div>
</div>
<div class="container">
  <div class="hero" style="background:linear-gradient(135deg, {cd['color']}, #1f242d);">
    <div class="hero-badge">{html.escape(cd['num'])}</div>
    <h1>{html.escape(cd['title_cn'])}</h1>
    <div class="hero-en">{html.escape(cd['title_en'])}</div>
    <div class="hero-meta">{html.escape(cd['artist'])}<br/>{html.escape(cd['meta'])}</div>
    <div class="tags">{tags_html}</div>
  </div>
  <div class="intro-card" style="--accent-c:{cd['color']}">
    <div class="intro-block">
      <div class="intro-label">唱片背景与故事</div>
      <p class="intro-text">{html.escape(cd['intro_story'])}</p>
    </div>
    <div class="intro-block">
      <div class="intro-label">这张盘的听感亮点</div>
      <p class="intro-text">{html.escape(cd['intro_highlights'])}</p>
    </div>
    <div class="intro-block">
      <div class="intro-label">居家聆听小贴士</div>
      <p class="intro-text">{html.escape(cd['intro_tips'])}</p>
    </div>
  </div>{extra_html}
  <div class="sec-title">
    <span>曲目详解</span>
    <span class="sec-hint">曲号与 CD 机屏幕一致</span>
  </div>
  {"".join(tracks_html)}
  <div class="footer-nav">
    <div>家里收藏 CD 导览 · 扫码即看</div>
    <a href="./index.html">查看全部 {len(CDS)} 张 CD 目录</a>
  </div>
</div>
{FONT_JS}
<script src="./shazam.js?v=7"></script>
</body>
</html>
"""

def render_index():
    cards = []
    search_index = []
    for cd in CDS:
        cd_text = " ".join([
            cd["num"], cd["title_cn"], cd["title_en"], cd["artist"],
            " ".join(cd["tags"]), cd["intro_story"], cd["intro_tips"]
        ]).lower()
        cards.append(f"""
        <a class="idx-card" data-slug="{cd['slug']}" href="./{cd['slug']}.html" style="--accent-c:{cd['color']}">
          <div class="idx-top">
            <span class="idx-num">{html.escape(cd['num'])}</span>
            <span class="idx-meta">{len(cd['tracks'])} 首</span>
          </div>
          <div class="idx-title">{html.escape(cd['title_cn'])}</div>
          <div class="idx-artist">{html.escape(cd['artist'])} · {html.escape(' / '.join(cd['tags']))}</div>
        </a>""")
        tracks_data = []
        for item in cd["tracks"]:
            num, cn, en, dur, desc = item[:5]
            tracks_data.append({
                "num": num,
                "cn": cn,
                "en": en,
                "dur": dur,
                "hay": f"{num} {cn} {en} {desc}".lower()
            })
        search_index.append({
            "slug": cd["slug"],
            "num": cd["num"],
            "title_cn": cd["title_cn"],
            "color": cd["color"],
            "hay": cd_text,
            "tracks": tracks_data
        })

    index_json = json.dumps(search_index, ensure_ascii=False).replace("</", "<\\/")

    search_js = f"""
<script>
(function(){{
  const DATA = {index_json};
  const input = document.getElementById('cd-search');
  const clearBtn = document.getElementById('cd-search-clear');
  const statusEl = document.getElementById('search-status');
  const cdListEl = document.getElementById('cd-list');
  const trackHitsWrap = document.getElementById('track-hits-wrap');
  const trackHitsEl = document.getElementById('track-hits');
  const emptyEl = document.getElementById('empty-state');
  const cards = Array.from(cdListEl.querySelectorAll('.idx-card'));

  function esc(s) {{
    return s.replace(/[&<>"']/g, c => ({{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}}[c]));
  }}

  function runSearch() {{
    const raw = input.value.trim();
    clearBtn.classList.toggle('show', raw.length > 0);
    if (!raw) {{
      cards.forEach(c => c.style.display = '');
      trackHitsWrap.style.display = 'none';
      trackHitsEl.innerHTML = '';
      statusEl.classList.remove('show');
      emptyEl.classList.remove('show');
      return;
    }}
    const terms = raw.toLowerCase().split(/\\s+/).filter(Boolean);
    const matchAll = (hay) => terms.every(t => hay.includes(t));

    let cdCount = 0;
    const matchedTracks = [];

    DATA.forEach((cd, idx) => {{
      const cdMatch = matchAll(cd.hay);
      cards[idx].style.display = cdMatch ? '' : 'none';
      if (cdMatch) cdCount++;
      cd.tracks.forEach(tr => {{
        if (matchAll(tr.hay + ' ' + cd.num.toLowerCase() + ' ' + cd.title_cn.toLowerCase())) {{
          matchedTracks.push({{ cd, tr }});
        }}
      }});
    }});

    if (matchedTracks.length > 0) {{
      trackHitsWrap.style.display = 'block';
      trackHitsEl.innerHTML = matchedTracks.slice(0, 40).map(({{ cd, tr }}) => `
        <a class="track-hit" href="./${{cd.slug}}.html#track-${{tr.num}}" style="--accent-c:${{cd.color}}">
          <div class="track-hit-top">
            <span>${{esc(cd.num)}} · 第 ${{esc(tr.num)}} 首 · ${{esc(cd.title_cn)}}</span>
            <span>${{esc(tr.dur)}}</span>
          </div>
          <div class="track-hit-title">${{esc(tr.cn)}}</div>
          <div class="track-hit-en">${{esc(tr.en)}}</div>
        </a>
      `).join('');
    }} else {{
      trackHitsWrap.style.display = 'none';
      trackHitsEl.innerHTML = '';
    }}

    const totalFound = cdCount + matchedTracks.length;
    if (totalFound === 0) {{
      statusEl.classList.remove('show');
      emptyEl.classList.add('show');
    }} else {{
      emptyEl.classList.remove('show');
      statusEl.textContent = `找到 ${{cdCount}} 张相关 CD、${{matchedTracks.length}} 首相关曲目`;
      statusEl.classList.add('show');
    }}
  }}

  input.addEventListener('input', runSearch);
  clearBtn.addEventListener('click', () => {{
    input.value = '';
    runSearch();
    input.focus();
  }});
}})();
</script>
"""

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>家庭 CD 收藏导览</title>
<style>{COMMON_CSS}</style>
</head>
<body>
<div class="topbar">
  <span class="nav-back">家庭 CD 收藏导览</span>
  <div style="display:flex;align-items:center;gap:6px;">
    <button class="shazam-btn-top" type="button" data-shazam-trigger>🎤 识曲</button>
    <button class="shazam-btn-top" type="button" data-autofollow-trigger>🔄 跟歌</button>
    <div class="font-switcher" aria-label="字体大小">
      <button data-sz="md">标准</button>
      <button data-sz="lg">大字</button>
      <button data-sz="xl">特大</button>
    </div>
  </div>
</div>
<div class="container">
  <div class="shazam-banner-row">
    <button class="shazam-banner" type="button" data-shazam-trigger>
      <div>
        <div class="shazam-banner-title">🎤 单次识曲</div>
        <div class="shazam-banner-sub">听 5～8 秒，立刻定位当前曲目与歌词</div>
      </div>
      <span class="shazam-banner-ico" aria-hidden="true">🎵</span>
    </button>
    <button class="shazam-banner af-banner" type="button" data-autofollow-trigger>
      <div>
        <div class="shazam-banner-title">🔄 自动跟歌</div>
        <div class="shazam-banner-sub">常驻持续监听，换歌自动跳转不中断</div>
      </div>
      <span class="shazam-banner-ico" aria-hidden="true">📡</span>
    </button>
  </div>
  <div class="intro-card" style="margin-bottom:16px; --accent-c:#8c3b2b;">
    <div class="intro-label">使用说明</div>
    <p class="intro-text">点击下方任意一张 CD，即可查看详细的唱片背景故事、聆听小贴士以及每一首曲目的中文赏析；曲目编号与客厅 CD 机屏幕显示完全一致。也可以直接在下方搜索框里找某首歌在第几张盘。</p>
  </div>
  <div class="search-wrap">
    <span class="search-icon" aria-hidden="true">🔍</span>
    <input id="cd-search" class="search-input" type="search" placeholder="搜专辑、歌手、歌名或场景（如：巴赫、哄睡、念故乡）" autocomplete="off" />
    <button id="cd-search-clear" class="search-clear" type="button" aria-label="清空搜索">✕</button>
  </div>
  <div id="search-status" class="search-status"></div>
  <div id="cd-list">
    {"".join(cards)}
  </div>
  <div id="track-hits-wrap" style="display:none;">
    <div class="hit-section-title">匹配的曲目（点击直达该曲）</div>
    <div id="track-hits"></div>
  </div>
  <div id="empty-state" class="empty-state">没有找到匹配的 CD 或曲目，换个关键词试试吧（比如：马友友、卡农、皇后、披头士）</div>
</div>
{FONT_JS}
{search_js}
<script src="./shazam.js?v=7"></script>
</body>
</html>
"""

(OUT_DIR / "index.html").write_text(render_index(), encoding="utf-8")
for cd in CDS:
    (OUT_DIR / f"{cd['slug']}.html").write_text(render_disc_page(cd), encoding="utf-8")

# Export machine-readable catalog.json for make_qr_sheet.mjs & cd-picker integration
catalog_out = []
for cd in CDS:
    tr_list = []
    for item in cd["tracks"]:
        num, cn, en, dur, desc = item[:5]
        tr_list.append({
            "num": num,
            "cn": cn,
            "en": en,
            "dur": dur,
            "desc": desc,
            "has_lyric": (cd["slug"], num) in FULL_LYRICS,
        })
    catalog_out.append({
        "slug": cd["slug"],
        "num": cd["num"],
        "title_cn": cd["title_cn"],
        "title_en": cd["title_en"],
        "artist": cd["artist"],
        "meta": cd.get("meta", ""),
        "color": cd["color"],
        "tags": cd.get("tags", []),
        "custom": bool(cd.get("custom", False)),
        "tracks": tr_list,
    })
(OUT_DIR / "catalog.json").write_text(json.dumps(catalog_out, ensure_ascii=False, indent=2), encoding="utf-8")

print(f"Built index.html + {len(CDS)} CD pages ({sum(len(c['tracks']) for c in CDS)} tracks, {len(FULL_LYRICS)} full lyrics embedded) in {OUT_DIR}")
