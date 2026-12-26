#!/usr/bin/env python3
import html
from pathlib import Path
from cd_data_part1 import CDS_PART1
from cd_data_part2 import CDS_PART2
from cd_data_part3 import CDS_PART3

OUT_DIR = Path("/Users/zk.he/.gemini/antigravity/scratch/family-cd-guide/docs")
OUT_DIR.mkdir(parents=True, exist_ok=True)

CDS = CDS_PART1 + CDS_PART2 + CDS_PART3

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
        tracks_html.append(f"""
        <div class="track-card">
          <div class="track-head">
            <span class="track-num" style="color:{cd['color']}">{num}</span>
            <span class="track-cn">{html.escape(cn)}</span>
            <span class="track-dur">{dur}</span>
          </div>
          <div class="track-en">{html.escape(en)}</div>
          <p class="track-desc">{html.escape(desc)}</p>{lyric_block}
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
  <div class="font-switcher" aria-label="字体大小">
    <button data-sz="md">标准</button>
    <button data-sz="lg">大字</button>
    <button data-sz="xl">特大</button>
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
</body>
</html>
"""

def render_index():
    cards = []
    for cd in CDS:
        cards.append(f"""
        <a class="idx-card" href="./{cd['slug']}.html" style="--accent-c:{cd['color']}">
          <div class="idx-top">
            <span class="idx-num">{html.escape(cd['num'])}</span>
            <span class="idx-meta">{len(cd['tracks'])} 首</span>
          </div>
          <div class="idx-title">{html.escape(cd['title_cn'])}</div>
          <div class="idx-artist">{html.escape(cd['artist'])} · {html.escape(' / '.join(cd['tags']))}</div>
        </a>""")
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
  <div class="font-switcher" aria-label="字体大小">
    <button data-sz="md">标准</button>
    <button data-sz="lg">大字</button>
    <button data-sz="xl">特大</button>
  </div>
</div>
<div class="container">
  <div class="intro-card" style="margin-bottom:18px; --accent-c:#8c3b2b;">
    <div class="intro-label">使用说明</div>
    <p class="intro-text">点击下方任意一张 CD，即可查看详细的唱片背景故事、聆听小贴士以及每一首曲目的中文赏析（英文歌唱专辑还可点开折叠按钮查看歌词含义与经典金句）；曲目编号与客厅 CD 机屏幕显示完全一致。右上角可随时切换大字号。</p>
  </div>
  {"".join(cards)}
</div>
{FONT_JS}
</body>
</html>
"""

(OUT_DIR / "index.html").write_text(render_index(), encoding="utf-8")
for cd in CDS:
    (OUT_DIR / f"{cd['slug']}.html").write_text(render_disc_page(cd), encoding="utf-8")

print(f"Built index.html + {len(CDS)} CD pages ({sum(len(c['tracks']) for c in CDS)} tracks) in {OUT_DIR}")
