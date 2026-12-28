(function () {
  const SR = 8000;
  const N_FFT = 1024;
  const HOP = 512;
  const BANDS = [
    [23, 41],
    [41, 72],
    [72, 126],
    [126, 215],
    [215, 330],
    [330, 461],
  ];
  const F_MIN = 23.0;
  const F_MAX = 461.0;
  const LOG_MIN = Math.log(F_MIN);
  const LOG_SPAN = Math.log(F_MAX) - LOG_MIN;
  const DT_STEP = 2;
  const DT_MIN_F = 4;
  const DT_MAX_F = 67;

  const BIN_TO_Q = new Uint8Array(N_FFT / 2 + 1);
  for (let f = 0; f <= N_FFT / 2; f++) {
    if (f <= F_MIN) BIN_TO_Q[f] = 0;
    else if (f >= F_MAX) BIN_TO_Q[f] = 127;
    else BIN_TO_Q[f] = Math.min(127, Math.floor(((Math.log(f) - LOG_MIN) * 128.0) / LOG_SPAN));
  }

  const HANN = new Float32Array(N_FFT);
  for (let i = 0; i < N_FFT; i++) {
    HANN[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N_FFT - 1)));
  }
  const BIT_REV = new Uint16Array(N_FFT);
  for (let i = 0; i < N_FFT; i++) {
    let x = i, y = 0;
    for (let b = 0; b < 10; b++) { y = (y << 1) | (x & 1); x >>= 1; }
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
      outMag[i] = Math.log1p(Math.hypot(re[i], im[i]) * 10.0);
    }
  }

  function downsampleTo8k(chunks, srcRate) {
    let totalLen = 0;
    for (const c of chunks) totalLen += c.length;
    const merged = new Float32Array(totalLen);
    let pos = 0;
    for (const c of chunks) { merged.set(c, pos); pos += c.length; }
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
    let maxAbs = 0;
    for (let i = 0; i < outLen; i++) {
      const a = Math.abs(out[i]);
      if (a > maxAbs) maxAbs = a;
    }
    if (maxAbs > 1e-5) {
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
    const bandProm = new Float32Array(nFrames * nBands);
    const mag = new Float32Array(N_FFT / 2 + 1);
    const frameBuf = new Float32Array(N_FFT);

    for (let t = 0; t < nFrames; t++) {
      const off = t * HOP;
      for (let i = 0; i < N_FFT; i++) frameBuf[i] = samples[off + i];
      fftMagLog(frameBuf, mag);
      for (let b = 0; b < nBands; b++) {
        const lo = BANDS[b][0], hi = BANDS[b][1];
        let bestBin = lo, bestVal = -1, sumV = 0;
        for (let f = lo; f < hi; f++) {
          const v = mag[f];
          sumV += v;
          if (v > bestVal) { bestVal = v; bestBin = f; }
        }
        const meanV = sumV / (hi - lo);
        bandBins[t * nBands + b] = bestBin;
        bandVals[t * nBands + b] = bestVal;
        bandProm[t * nBands + b] = bestVal - meanV;
      }
    }

    const peaks = [];
    for (let t = 1; t < nFrames - 1; t++) {
      const cands = [];
      for (let b = 0; b < nBands; b++) {
        const idx = t * nBands + b;
        const v = bandVals[idx];
        const p = bandProm[idx];
        if (v > 0.30 && p > 0.14 && v >= bandVals[idx - nBands] && v > bandVals[idx + nBands]) {
          cands.push([p, BIN_TO_Q[bandBins[idx]]]);
        }
      }
      if (!cands.length) continue;
      cands.sort((a, b) => b[0] - a[0]);
      const take = Math.min(3, cands.length);
      for (let k = 0; k < take; k++) {
        peaks.push([t, cands[k][1]]);
      }
    }

    // Generate query hashes with ±1 dt_bin tolerance for room reverb robustness
    const qHashes = [];
    for (let i = 0; i < peaks.length; i++) {
      const t1 = peaks[i][0], q1 = peaks[i][1];
      let paired = 0;
      for (let j = i + 1; j < peaks.length; j++) {
        const t2 = peaks[j][0], q2 = peaks[j][1];
        const dt = t2 - t1;
        if (dt < DT_MIN_F) continue;
        if (dt > DT_MAX_F) break;
        const dtBin = Math.floor((dt - DT_MIN_F) / DT_STEP);
        qHashes.push([(q1 << 12) | (q2 << 5) | dtBin, t1]);
        if (dtBin > 0) qHashes.push([(q1 << 12) | (q2 << 5) | (dtBin - 1), t1]);
        if (dtBin < 31) qHashes.push([(q1 << 12) | (q2 << 5) | (dtBin + 1), t1]);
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
      if (onProgress) onProgress('正在首次加载家里 17 张 CD 声纹库（约 3 MB）…');
      const [metaRes, binRes] = await Promise.all([
        fetch('./fp_meta.json?v=2'),
        fetch('./fingerprints.bin?v=2')
      ]);
      if (!metaRes.ok || !binRes.ok) throw new Error('声纹库加载失败，请检查网络');
      const meta = await metaRes.json();
      const buf = await binRes.arrayBuffer();
      const dv = new DataView(buf);
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
      if (magic !== 'FCD2') throw new Error('声纹库版本更新中，请刷新页面重试');
      const numBuckets = dv.getUint32(4, true);
      const totalEntries = dv.getUint32(8, true);
      const counts = new Uint8Array(buf, 12, numBuckets);
      const offsets = new Uint32Array(numBuckets + 1);
      let acc = 0;
      for (let i = 0; i < numBuckets; i++) {
        offsets[i] = acc;
        acc += counts[i];
      }
      offsets[numBuckets] = acc;
      const postings = new Uint8Array(buf, 12 + numBuckets, totalEntries * 3);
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
        const deltaBin = Math.round((tdb - tq) / 3);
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
        <div id="szMsg" class="shazam-msg">把手机举向音箱，听几秒就能直接跳到这首歌的简介和歌词</div>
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
      const confident = top.score >= 28 && (!second || top.score >= second.score * 1.85);
      const acceptable = isFinal && top.score >= 16 && (!second || top.score >= second.score * 1.35);
      if (!confident && !acceptable) return false;

      stopCapture();
      const t = top.track;
      const targetUrl = `./${t.slug}.html#track-${t.num}`;
      document.getElementById('szOrb').textContent = '🎵';
      document.getElementById('szTitle').textContent = '找到这首歌了！';
      document.getElementById('szMsg').textContent = '1 秒后自动跳转并定位到这首歌…';
      document.getElementById('szMeter').style.width = '100%';
      let altHtml = '';
      if (second && second.score >= 6 && (second.track.slug !== t.slug || second.track.num !== t.num)) {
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
        title.textContent = '正在聆听音乐…';
        msg.textContent = '请把手机靠近音箱，保持安静约 6～9 秒';
        const startTime = Date.now();
        const MAX_MS = 9500;
        let checked5 = false;
        let checked7 = false;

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

          if (!checked5 && elapsed >= 5000) {
            checked5 = true;
            const s8 = downsampleTo8k(chunks, ctx.sampleRate);
            const ranked = matchHashes(extractQueryHashes(s8), db);
            if (showResult(ranked, false)) return;
          }
          if (!checked7 && elapsed >= 7200) {
            checked7 = true;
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
              msg.textContent = '请把手机靠近音箱一点、避开人声再重试（仅支持家里收藏的 17 张 CD）';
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
