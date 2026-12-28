(function () {
  const SR = 8000;
  const N_FFT = 1024;
  const HOP = 512;
  const BANDS = [[16, 35], [35, 69], [69, 137], [137, 257], [257, 449]];
  const F_MIN = 16;
  const F_SPAN = 433;
  const DT_MIN = 3;
  const DT_MAX = 34;

  // Precompute Hann window & bit-reversal / twiddle tables for 1024-pt Radix-2 FFT
  const HANN = new Float32Array(N_FFT);
  for (let i = 0; i < N_FFT; i++) {
    HANN[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N_FFT - 1)));
  }
  const BIT_REV = new Uint16Array(N_FFT);
  for (let i = 0; i < N_FFT; i++) {
    let x = i, y = 0;
    for (let b = 0; b < 10; b++) {
      y = (y << 1) | (x & 1);
      x >>= 1;
    }
    BIT_REV[i] = y;
  }
  const COS_T = new Float32Array(N_FFT / 2);
  const SIN_T = new Float32Array(N_FFT / 2);
  for (let i = 0; i < N_FFT / 2; i++) {
    const ang = (-2 * Math.PI * i) / N_FFT;
    COS_T[i] = Math.cos(ang);
    SIN_T[i] = Math.sin(ang);
  }

  function fftMagLog(frame, outMag) {
    const re = new Float32Array(N_FFT);
    const im = new Float32Array(N_FFT);
    for (let i = 0; i < N_FFT; i++) {
      re[BIT_REV[i]] = frame[i] * HANN[i];
    }
    for (let size = 2; size <= N_FFT; size <<= 1) {
      const half = size >> 1;
      const step = N_FFT / size;
      for (let i = 0; i < N_FFT; i += size) {
        let k = 0;
        for (let j = i; j < i + half; j++) {
          const wr = COS_T[k];
          const wi = SIN_T[k];
          const l = j + half;
          const tr = wr * re[l] - wi * im[l];
          const ti = wr * im[l] + wi * re[l];
          re[l] = re[j] - tr;
          im[l] = im[j] - ti;
          re[j] += tr;
          im[j] += ti;
          k += step;
        }
      }
    }
    for (let i = 0; i <= N_FFT / 2; i++) {
      outMag[i] = Math.log1p(Math.hypot(re[i], im[i]));
    }
  }

  function downsampleTo8k(chunks, srcRate) {
    let totalLen = 0;
    for (const c of chunks) totalLen += c.length;
    const merged = new Float32Array(totalLen);
    let pos = 0;
    for (const c of chunks) {
      merged.set(c, pos);
      pos += c.length;
    }
    const ratio = srcRate / SR;
    const outLen = Math.floor(totalLen / ratio);
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(totalLen, Math.floor((i + 1) * ratio));
      let sum = 0;
      const cnt = Math.max(1, end - start);
      for (let j = start; j < end; j++) sum += merged[j];
      out[i] = sum / cnt;
    }
    // Normalize gain so quiet phone recordings still pass threshold
    let maxAbs = 0;
    for (let i = 0; i < outLen; i++) {
      const a = Math.abs(out[i]);
      if (a > maxAbs) maxAbs = a;
    }
    if (maxAbs > 1e-4) {
      const scale = 0.85 / maxAbs;
      for (let i = 0; i < outLen; i++) out[i] *= scale;
    }
    return out;
  }

  function extractQueryHashes(samples) {
    const n = samples.length;
    if (n < N_FFT * 3) return [];
    const nFrames = Math.floor((n - N_FFT) / HOP) + 1;
    const nBands = BANDS.length;
    const bandBins = new Int32Array(nFrames * nBands);
    const bandVals = new Float32Array(nFrames * nBands);
    const frameMean = new Float32Array(nFrames);
    const mag = new Float32Array(N_FFT / 2 + 1);
    const frameBuf = new Float32Array(N_FFT);

    for (let t = 0; t < nFrames; t++) {
      const off = t * HOP;
      for (let i = 0; i < N_FFT; i++) frameBuf[i] = samples[off + i];
      fftMagLog(frameBuf, mag);
      let sumB = 0;
      for (let b = 0; b < nBands; b++) {
        const lo = BANDS[b][0], hi = BANDS[b][1];
        let bestBin = lo, bestVal = -1;
        for (let f = lo; f < hi; f++) {
          if (mag[f] > bestVal) { bestVal = mag[f]; bestBin = f; }
        }
        bandBins[t * nBands + b] = bestBin;
        bandVals[t * nBands + b] = bestVal;
        sumB += bestVal;
      }
      frameMean[t] = sumB / nBands;
    }

    const peaks = [];
    for (let t = 1; t < nFrames - 1; t++) {
      const thresh = Math.max(0.05, frameMean[t] * 0.88);
      const cands = [];
      for (let b = 0; b < nBands; b++) {
        const idx = t * nBands + b;
        const v = bandVals[idx];
        if (v >= thresh && v >= bandVals[idx - nBands] && v > bandVals[idx + nBands]) {
          cands.push([v, bandBins[idx]]);
        }
      }
      if (!cands.length) continue;
      cands.sort((a, b) => b[0] - a[0]);
      const take = Math.min(3, cands.length);
      for (let k = 0; k < take; k++) {
        const q = Math.min(63, Math.floor(((cands[k][1] - F_MIN) * 64) / F_SPAN));
        peaks.push([t, q]);
      }
    }

    const qHashes = [];
    for (let i = 0; i < peaks.length; i++) {
      const t1 = peaks[i][0], q1 = peaks[i][1];
      let paired = 0;
      for (let j = i + 1; j < peaks.length; j++) {
        const t2 = peaks[j][0], q2 = peaks[j][1];
        const dt = t2 - t1;
        if (dt < DT_MIN) continue;
        if (dt > DT_MAX) break;
        const h = (q1 << 11) | (q2 << 5) | (dt - DT_MIN);
        qHashes.push([h, t1]);
        paired++;
        if (paired >= 5) break;
      }
    }
    return qHashes;
  }

  let dbCache = null;
  let dbLoading = null;

  async function loadDB(onProgress) {
    if (dbCache) return dbCache;
    if (dbLoading) return dbLoading;
    dbLoading = (async () => {
      if (onProgress) onProgress('正在首次加载家里 17 张 CD 声纹库（约 2 MB）…');
      const [metaRes, binRes] = await Promise.all([
        fetch('./fp_meta.json'),
        fetch('./fingerprints.bin')
      ]);
      if (!metaRes.ok || !binRes.ok) throw new Error('声纹库加载失败，请检查网络');
      const meta = await metaRes.json();
      const buf = await binRes.arrayBuffer();
      const dv = new DataView(buf);
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
      if (magic !== 'FCD1') throw new Error('声纹库格式不匹配');
      const numBuckets = dv.getUint32(4, true);
      const totalEntries = dv.getUint32(8, true);
      const counts = new Uint16Array(buf, 12, numBuckets);
      const offsets = new Uint32Array(numBuckets + 1);
      let acc = 0;
      for (let i = 0; i < numBuckets; i++) {
        offsets[i] = acc;
        acc += counts[i];
      }
      offsets[numBuckets] = acc;
      const postings = new Uint8Array(buf, 12 + numBuckets * 2, totalEntries * 3);
      dbCache = { meta, offsets, postings, numBuckets };
      return dbCache;
    })();
    try {
      return await dbLoading;
    } catch (e) {
      dbLoading = null;
      throw e;
    }
  }

  function matchHashes(qHashes, db) {
    const { meta, offsets, postings } = db;
    // Map (trackId * 65536 + (deltaBin + 32768)) -> vote count
    const votes = new Map();
    const bestPerTrack = new Int32Array(meta.length);

    for (let i = 0; i < qHashes.length; i++) {
      const h = qHashes[i][0];
      const tq = qHashes[i][1];
      const s = offsets[h];
      const e = offsets[h + 1];
      for (let p = s; p < e; p++) {
        const b = p * 3;
        const packed = postings[b] | (postings[b + 1] << 8) | (postings[b + 2] << 16);
        const trackId = packed >>> 15;
        const tdb = packed & 0x7FFF;
        const deltaBin = Math.round((tdb - tq) / 2);
        const key = trackId * 65536 + (deltaBin + 32768);
        const nv = (votes.get(key) || 0) + 1;
        votes.set(key, nv);
        if (nv > bestPerTrack[trackId]) bestPerTrack[trackId] = nv;
      }
    }

    const ranked = [];
    for (let tid = 0; tid < meta.length; tid++) {
      if (bestPerTrack[tid] > 0) {
        ranked.push({ track: meta[tid], score: bestPerTrack[tid] });
      }
    }
    ranked.sort((a, b) => b.score - a.score);
    return ranked.slice(0, 3);
  }

  // ---- Modal UI ----
  const STYLE_CSS = `
    .shazam-btn-top {
      border: none;
      background: #8c3b2b;
      color: #fff;
      padding: 6px 12px;
      border-radius: 99px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      white-space: nowrap;
      box-shadow: 0 2px 8px rgba(140, 59, 43, 0.25);
    }
    .shazam-btn-top:active { transform: scale(0.96); }
    .shazam-banner {
      width: 100%;
      border: none;
      background: linear-gradient(135deg, #8c3b2b, #c85a32);
      color: #fff;
      border-radius: 16px;
      padding: 15px 18px;
      margin-bottom: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      text-align: left;
      box-shadow: 0 6px 18px rgba(140, 59, 43, 0.22);
    }
    .shazam-banner:active { transform: scale(0.99); }
    .shazam-banner-title { font-size: 1.04em; font-weight: 700; }
    .shazam-banner-sub { font-size: 0.78em; opacity: 0.9; margin-top: 2px; }
    .shazam-banner-ico {
      width: 44px; height: 44px; border-radius: 50%;
      background: rgba(255,255,255,0.22);
      display: flex; align-items: center; justify-content: center;
      font-size: 22px; flex-shrink: 0;
    }
    .shazam-mask {
      position: fixed; inset: 0; z-index: 999;
      background: rgba(20, 18, 16, 0.62);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: none; align-items: center; justify-content: center;
      padding: 18px;
    }
    .shazam-mask.open { display: flex; }
    .shazam-modal {
      width: 100%; max-width: 400px;
      background: #fff; border-radius: 22px;
      padding: 24px 20px 20px;
      text-align: center;
      box-shadow: 0 20px 50px rgba(0,0,0,0.28);
    }
    .shazam-orb {
      width: 82px; height: 82px; border-radius: 50%;
      margin: 4px auto 14px;
      background: linear-gradient(135deg, #8c3b2b, #d4653f);
      color: #fff; font-size: 36px;
      display: flex; align-items: center; justify-content: center;
      position: relative;
    }
    .shazam-orb.listening::after {
      content: ""; position: absolute; inset: -10px;
      border-radius: 50%; border: 3px solid rgba(200, 90, 50, 0.45);
      animation: szPulse 1.2s infinite ease-out;
    }
    @keyframes szPulse {
      0% { transform: scale(0.92); opacity: 0.9; }
      100% { transform: scale(1.32); opacity: 0; }
    }
    .shazam-title { font-size: 1.12em; font-weight: 800; color: #1f1f1f; margin-bottom: 6px; }
    .shazam-msg { font-size: 0.88em; color: #5c5c60; line-height: 1.55; min-height: 2.6em; }
    .shazam-meter-bg {
      height: 8px; background: #eeeae4; border-radius: 99px;
      overflow: hidden; margin: 12px 0 14px;
    }
    .shazam-meter-fill {
      height: 100%; width: 0%;
      background: linear-gradient(90deg, #8c3b2b, #e07a5f);
      border-radius: 99px; transition: width 0.12s linear;
    }
    .shazam-result-card {
      text-align: left; background: #faf6f1; border: 1.5px solid #e6d7c8;
      border-radius: 14px; padding: 12px 14px; margin: 10px 0;
      text-decoration: none; color: inherit; display: block;
    }
    .shazam-result-cd { font-size: 0.78em; font-weight: 700; color: #8c3b2b; }
    .shazam-result-song { font-size: 1.04em; font-weight: 800; color: #1f1f1f; margin-top: 2px; }
    .shazam-result-en { font-size: 0.76em; color: #7a746e; margin-top: 2px; }
    .shazam-alt { font-size: 0.8em; color: #666; margin-top: 8px; text-align: left; }
    .shazam-alt a { color: #8c3b2b; font-weight: 600; text-decoration: none; }
    .shazam-actions { display: flex; gap: 10px; margin-top: 16px; }
    .shazam-act-btn {
      flex: 1; border: none; border-radius: 12px; padding: 11px 14px;
      font-size: 0.92em; font-weight: 700; cursor: pointer;
    }
    .shazam-act-primary { background: #8c3b2b; color: #fff; }
    .shazam-act-sec { background: #f0ece6; color: #333; }
  `;

  function injectUI() {
    const st = document.createElement('style');
    st.textContent = STYLE_CSS;
    document.head.appendChild(st);

    const mask = document.createElement('div');
    mask.className = 'shazam-mask';
    mask.id = 'shazamMask';
    mask.innerHTML = `
      <div class="shazam-modal">
        <div id="szOrb" class="shazam-orb">🎤</div>
        <div id="szTitle" class="shazam-title">听歌识曲</div>
        <div id="szMsg" class="shazam-msg">把手机举向客厅音箱，听几秒就能直接跳到这首歌的简介和歌词</div>
        <div class="shazam-meter-bg"><div id="szMeter" class="shazam-meter-fill"></div></div>
        <div id="szResult"></div>
        <div class="shazam-actions">
          <button id="szRetry" class="shazam-act-btn shazam-act-primary" style="display:none;">再听一次</button>
          <button id="szClose" class="shazam-act-btn shazam-act-sec">关闭</button>
        </div>
      </div>
    `;
    document.body.appendChild(mask);

    let activeStream = null;
    let activeCtx = null;
    let activeProc = null;
    let activeTimer = null;
    let jumpTimer = null;
    let stopped = false;

    function stopCapture() {
      stopped = true;
      if (activeTimer) { clearInterval(activeTimer); activeTimer = null; }
      if (jumpTimer) { clearTimeout(jumpTimer); jumpTimer = null; }
      try { if (activeProc) activeProc.disconnect(); } catch (_) {}
      try { if (activeCtx) activeCtx.close(); } catch (_) {}
      try { if (activeStream) activeStream.getTracks().forEach(t => t.stop()); } catch (_) {}
      activeProc = null; activeCtx = null; activeStream = null;
      document.getElementById('szOrb').classList.remove('listening');
    }

    function closeModal() {
      stopCapture();
      mask.classList.remove('open');
    }

    document.getElementById('szClose').onclick = closeModal;
    mask.onclick = (e) => { if (e.target === mask) closeModal(); };
    document.getElementById('szRetry').onclick = () => startRecognize();

    function showResult(ranked, isFinal) {
      if (!ranked || ranked.length === 0) return false;
      const top = ranked[0];
      const second = ranked[1];
      const confident = top.score >= 16 && (!second || top.score >= second.score * 2.2);
      const acceptable = isFinal && top.score >= 6 && (!second || top.score >= second.score * 1.35 || top.score >= 10);
      if (!confident && !acceptable) return false;

      stopCapture();
      const t = top.track;
      const targetUrl = `./${t.slug}.html#track-${t.num}`;
      document.getElementById('szOrb').textContent = '🎵';
      document.getElementById('szTitle').textContent = '找到这首歌了！';
      document.getElementById('szMsg').textContent = '1 秒后自动跳转并定位到这首歌…';
      document.getElementById('szMeter').style.width = '100%';
      let altHtml = '';
      if (second && second.score >= 6 && second.track.slug !== t.slug) {
        const s2 = second.track;
        altHtml = `<div class="shazam-alt">如果放的是另一版本：<a href="./${s2.slug}.html#track-${s2.num}">${s2.cd_num} · 第 ${s2.num} 首《${s2.cn}》</a></div>`;
      }
      document.getElementById('szResult').innerHTML = `
        <a class="shazam-result-card" href="${targetUrl}">
          <div class="shazam-result-cd">${t.cd_num} · 第 ${t.num} 首 · ${t.cd_title}</div>
          <div class="shazam-result-song">${t.cn}</div>
          <div class="shazam-result-en">${t.en}</div>
        </a>${altHtml}
      `;
      document.getElementById('szRetry').style.display = '';
      jumpTimer = setTimeout(() => {
        closeModal();
        if (window.location.pathname.endsWith(`/${t.slug}.html`)) {
          window.location.hash = `track-${t.num}`;
          const el = document.getElementById(`track-${t.num}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          window.location.href = targetUrl;
        }
      }, 1100);
      return true;
    }

    async function startRecognize() {
      stopCapture();
      stopped = false;
      mask.classList.add('open');
      const orb = document.getElementById('szOrb');
      const title = document.getElementById('szTitle');
      const msg = document.getElementById('szMsg');
      const meter = document.getElementById('szMeter');
      const resBox = document.getElementById('szResult');
      const retryBtn = document.getElementById('szRetry');
      orb.textContent = '🎤';
      title.textContent = '准备听歌识曲…';
      msg.textContent = '正在准备麦克风与声纹库…';
      meter.style.width = '5%';
      resBox.innerHTML = '';
      retryBtn.style.display = 'none';

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('当前浏览器不支持麦克风，请用 Safari 或微信打开本网页');
        }
        const [db, stream] = await Promise.all([
          loadDB((txt) => { msg.textContent = txt; }),
          navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true }
          })
        ]);
        if (stopped) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        activeStream = stream;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') await ctx.resume();
        activeCtx = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const proc = ctx.createScriptProcessor(4096, 1, 1);
        activeProc = proc;

        const chunks = [];
        let latestRms = 0;
        proc.onaudioprocess = (ev) => {
          if (stopped) return;
          const inp = ev.inputBuffer.getChannelData(0);
          chunks.push(new Float32Array(inp));
          let s = 0;
          for (let i = 0; i < inp.length; i += 8) s += inp[i] * inp[i];
          latestRms = Math.sqrt(s / (inp.length / 8));
        };
        src.connect(proc);
        proc.connect(ctx.destination);

        orb.classList.add('listening');
        title.textContent = '正在聆听客厅音乐…';
        msg.textContent = '请把手机靠近音箱，保持安静约 6～8 秒';
        const startTime = Date.now();
        const MAX_MS = 8500;
        let checked4 = false;
        let checked6 = false;

        activeTimer = setInterval(() => {
          if (stopped) return;
          const elapsed = Date.now() - startTime;
          const pct = Math.min(98, Math.round((elapsed / MAX_MS) * 100));
          meter.style.width = pct + '%';
          if (elapsed > 1200 && latestRms < 0.002) {
            msg.textContent = '声音有点小，可以把手机再靠近音箱一点…';
          } else {
            msg.textContent = `正在识别家里 17 张 CD（${Math.ceil((MAX_MS - elapsed) / 1000)} 秒）…`;
          }

          if (!checked4 && elapsed >= 4500) {
            checked4 = true;
            const s8 = downsampleTo8k(chunks, ctx.sampleRate);
            const ranked = matchHashes(extractQueryHashes(s8), db);
            if (showResult(ranked, false)) return;
          }
          if (!checked6 && elapsed >= 6500) {
            checked6 = true;
            const s8 = downsampleTo8k(chunks, ctx.sampleRate);
            const ranked = matchHashes(extractQueryHashes(s8), db);
            if (showResult(ranked, false)) return;
          }
          if (elapsed >= MAX_MS) {
            const s8 = downsampleTo8k(chunks, ctx.sampleRate);
            const ranked = matchHashes(extractQueryHashes(s8), db);
            if (!showResult(ranked, true)) {
              stopCapture();
              orb.textContent = '🤔';
              title.textContent = '暂时没听清楚这首歌';
              msg.textContent = '请把手机再靠近音箱一点，避开说话声后再点下方重试（仅支持家里收藏的 17 张 CD）';
              meter.style.width = '0%';
              retryBtn.style.display = '';
            }
          }
        }, 250);
      } catch (err) {
        stopCapture();
        orb.textContent = '⚠️';
        title.textContent = '无法启动听歌识曲';
        msg.textContent = (err && err.name === 'NotAllowedError')
          ? '请先在浏览器弹窗中允许使用麦克风权限，然后再点重试。'
          : (err && err.message ? err.message : '麦克风启动失败，请重试');
        retryBtn.style.display = '';
      }
    }

    document.querySelectorAll('[data-shazam-trigger]').forEach(btn => {
      btn.addEventListener('click', startRecognize);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectUI);
  } else {
    injectUI();
  }
})();
