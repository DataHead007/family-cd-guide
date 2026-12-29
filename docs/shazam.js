(function () {
  const SR = 8000;
  const N_FFT = 1024;
  const HOP = 256; // V4: 32ms per frame (31.25 fps) for 1-3s recognition
  const BANDS = [
    [20, 38],
    [38, 68],
    [68, 120],
    [120, 205],
    [205, 325],
    [325, 461],
  ];
  const F_MIN = 20.0;
  const F_MAX = 461.0;
  const LOG_MIN = Math.log(F_MIN);
  const LOG_SPAN = Math.log(F_MAX) - LOG_MIN;
  const DT_STEP = 2;
  const DT_MIN_F = 3;
  const DT_MAX_F = 66;

  // Precomputed IDF weight table (rare hashes weigh much more than dense buckets)
  const IDF_TBL = new Float32Array(4096);
  for (let c = 1; c < 4096; c++) {
    IDF_TBL[c] = 10.0 / Math.log2(c + 4.0);
  }

  const BIN_TO_Q = new Uint8Array(N_FFT / 2 + 1);
  for (let f = 0; f <= N_FFT / 2; f++) {
    if (f <= F_MIN) BIN_TO_Q[f] = 0;
    else if (f >= F_MAX) BIN_TO_Q[f] = 63;
    else BIN_TO_Q[f] = Math.min(63, Math.floor(((Math.log(f) - LOG_MIN) * 64.0) / LOG_SPAN));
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

  function downsampleChunksTo8k(chunks, srcRate, maxTailSec) {
    let totalLen = 0;
    for (const c of chunks) totalLen += c.length;
    const maxSrc = maxTailSec ? Math.min(totalLen, Math.floor(maxTailSec * srcRate)) : totalLen;
    const skip = totalLen - maxSrc;
    const merged = new Float32Array(maxSrc);
    let srcPos = 0, dstPos = 0;
    for (const c of chunks) {
      const cEnd = srcPos + c.length;
      if (cEnd > skip) {
        const from = Math.max(0, skip - srcPos);
        const slice = from > 0 ? c.subarray(from) : c;
        merged.set(slice, dstPos);
        dstPos += slice.length;
      }
      srcPos = cEnd;
    }
    const ratio = srcRate / SR;
    const outLen = Math.floor(maxSrc / ratio);
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(maxSrc, Math.floor((i + 1) * ratio));
      let sum = 0;
      const cnt = Math.max(1, end - start);
      for (let j = start; j < end; j++) sum += merged[j];
      out[i] = sum / cnt;
    }
    // Local 0.5s block RMS leveling + tanh soft-limiter:
    // 1) Boosts ultra-quiet night-time volume up to 350x cleanly
    // 2) Prevents sudden coughs/talking/clatter from crushing surrounding music
    const blk = 4000; // 0.5s at 8kHz
    for (let s = 0; s < outLen; s += blk) {
      const end = Math.min(outLen, s + blk);
      let sq = 0;
      for (let i = s; i < end; i++) sq += out[i] * out[i];
      const rms = Math.sqrt(sq / Math.max(1, end - s)) + 1e-6;
      const gain = Math.min(350.0, 0.14 / rms);
      for (let i = s; i < end; i++) {
        out[i] = Math.tanh(out[i] * gain) * 0.85;
      }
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
        if (v > 0.30 && p > 0.16 && v >= bandVals[idx - nBands] && v > bandVals[idx + nBands]) {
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
        const base = (q1 << 11) | (q2 << 5);
        qHashes.push([base | dtBin, t1, 1.0]);
        if (dtBin > 0) qHashes.push([base | (dtBin - 1), t1, 0.55]);
        if (dtBin < 31) qHashes.push([base | (dtBin + 1), t1, 0.55]);
        paired++;
        if (paired >= 5) break;
      }
    }
    return qHashes;
  }

  let dbCache = null;
  let dbLoading = null;
  let dbProgressListeners = [];

  function emitDbProgress(txt) {
    for (const fn of dbProgressListeners) {
      try { fn(txt); } catch (_) {}
    }
  }

  async function fetchCachedBytes(url, onBytes, cacheName) {
    if ('caches' in window) {
      try {
        const cache = await caches.open(cacheName);
        const hit = await cache.match(url);
        if (hit && hit.ok) {
          const buf = new Uint8Array(await hit.arrayBuffer());
          if (onBytes) onBytes(buf.byteLength, buf.byteLength, true);
          return buf;
        }
        const res = await fetch(url);
        if (!res.ok) throw new Error('声纹库加载失败，请检查网络');
        const total = parseInt(res.headers.get('content-length') || '0', 10);
        let bytes;
        if (res.body && res.body.getReader) {
          const reader = res.body.getReader();
          const parts = [];
          let got = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            parts.push(value);
            got += value.byteLength;
            if (onBytes) onBytes(got, total || got, false);
          }
          bytes = new Uint8Array(got);
          let pos = 0;
          for (const p of parts) { bytes.set(p, pos); pos += p.byteLength; }
        } else {
          bytes = new Uint8Array(await res.arrayBuffer());
          if (onBytes) onBytes(bytes.byteLength, bytes.byteLength, false);
        }
        cache.put(url, new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => {});
        caches.keys().then(keys => keys.forEach(k => {
          if (k.startsWith('family-cd-fp-') && k !== cacheName) caches.delete(k);
        })).catch(() => {});
        return bytes;
      } catch (_) {}
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error('声纹库加载失败，请检查网络');
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (onBytes) onBytes(bytes.byteLength, bytes.byteLength, false);
    return bytes;
  }

  async function gunzipBytes(gzUint8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('当前浏览器版本过旧，请用系统自带 Safari 或最新版微信打开');
    }
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([gzUint8]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer();
  }

  async function loadDB(onProgress) {
    if (dbCache) return dbCache;
    if (onProgress) dbProgressListeners.push(onProgress);
    if (dbLoading) return dbLoading;
    dbLoading = (async () => {
      const CACHE_NAME = 'family-cd-fp-v4-intro';
      const CHUNK_URLS = [
        './fp_v4_0.dat?v=5',
        './fp_v4_1.dat?v=5',
        './fp_v4_2.dat?v=5',
        './fp_v4_3.dat?v=5',
      ];
      emitDbProgress('正在 4 通道加速下载高精前奏版声纹库（首次下载后永久缓存）…');

      const chunkGot = [0, 0, 0, 0];
      const chunkTot = [3200000, 3200000, 3200000, 3200000];
      let lastEmit = 0;

      const metaPromise = fetchCachedBytes('./fp_meta.json?v=5', null, CACHE_NAME)
        .then(u8 => JSON.parse(new TextDecoder().decode(u8)));

      const chunkPromises = CHUNK_URLS.map((url, idx) =>
        fetchCachedBytes(url, (got, tot, fromCache) => {
          chunkGot[idx] = got;
          if (tot > 0) chunkTot[idx] = tot;
          if (fromCache) return;
          const now = Date.now();
          if (now - lastEmit > 200) {
            lastEmit = now;
            const sumGot = chunkGot[0] + chunkGot[1] + chunkGot[2] + chunkGot[3];
            const sumTot = chunkTot[0] + chunkTot[1] + chunkTot[2] + chunkTot[3];
            const pct = Math.min(99, Math.round((sumGot / Math.max(1, sumTot)) * 100));
            emitDbProgress(`4 通道加速下载声纹库 ${pct}%（${(sumGot / 1048576).toFixed(1)} / ${(sumTot / 1048576).toFixed(1)} MB）`);
          }
        }, CACHE_NAME)
      );

      const [meta, ...chunks] = await Promise.all([metaPromise, ...chunkPromises]);
      emitDbProgress('正在极速解压声纹库…');
      let gzLen = 0;
      for (const c of chunks) gzLen += c.byteLength;
      const gzMerged = new Uint8Array(gzLen);
      let pos = 0;
      for (const c of chunks) { gzMerged.set(c, pos); pos += c.byteLength; }

      const buf = await gunzipBytes(gzMerged);
      const dv = new DataView(buf);
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
      if (magic !== 'FCP4') throw new Error('声纹库正在更新，请刷新页面后重试');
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
      const baseOff = 12 + numBuckets * 2;
      const p0 = new Uint8Array(buf, baseOff, totalEntries);
      const p1 = new Uint8Array(buf, baseOff + totalEntries, totalEntries);
      const p2 = new Uint8Array(buf, baseOff + totalEntries * 2, totalEntries);
      dbCache = { meta, offsets, p0, p1, p2, numBuckets };
      dbProgressListeners = [];
      return dbCache;
    })();
    try {
      return await dbLoading;
    } catch (e) {
      dbLoading = null;
      dbProgressListeners = [];
      throw e;
    }
  }

  function matchHashes(qHashes, db, clipDurSec) {
    const { meta, offsets, p0, p1, p2 } = db;
    const votes = new Map();
    const bestPerTrack = new Float32Array(meta.length);
    const bestDeltaPerTrack = new Int32Array(meta.length);

    for (let i = 0; i < qHashes.length; i++) {
      const h = qHashes[i][0];
      const tq = qHashes[i][1];
      const mult = qHashes[i][2];
      const s = offsets[h];
      const e = offsets[h + 1];
      const cnt = e - s;
      if (cnt === 0) continue;
      const w = IDF_TBL[cnt < 4096 ? cnt : 4095] * mult;
      for (let p = s; p < e; p++) {
        const packed = p0[p] | (p1[p] << 8) | (p2[p] << 16);
        const trackId = packed >>> 15;
        const tdb = packed & 0x7FFF;
        const deltaBin = Math.round((tdb - tq) / 4);
        const key = trackId * 65536 + (deltaBin + 32768);
        const nv = (votes.get(key) || 0) + w;
        votes.set(key, nv);
        if (nv > bestPerTrack[trackId]) {
          bestPerTrack[trackId] = nv;
          bestDeltaPerTrack[trackId] = deltaBin;
        }
      }
    }

    const ranked = [];
    const durAdd = clipDurSec || 0;
    for (let tid = 0; tid < meta.length; tid++) {
      if (bestPerTrack[tid] > 0) {
        const posSec = Math.max(0, bestDeltaPerTrack[tid] * 0.128 + durAdd);
        ranked.push({ track: meta[tid], score: bestPerTrack[tid], posSec });
      }
    }
    ranked.sort((a, b) => b.score - a.score);
    return ranked.slice(0, 3);
  }

  function isConfidentHit(ranked, modeHint, prevCand, nextExpectedKey) {
    if (!ranked || !ranked.length) return false;
    const top = ranked[0];
    const second = ranked[1];
    const ratio = second ? (top.score / (second.score + 1e-6)) : 99;
    const topKey = `${top.track.slug}#${top.track.num}`;
    const sameCd = (currentSlug !== 'index' && top.track.slug === currentSlug);

    // Sequential Next-Track Turbo Lock:
    // When previous song on this CD just finished and next physical track matches near start (0..28s),
    // switch in 3-4s even during quiet/repetitive synth intros (e.g. Radio Ga Ga)!
    if (nextExpectedKey && topKey === nextExpectedKey && top.posSec >= 0 && top.posSec <= 28) {
      if (top.score >= 12 && ratio >= 1.15) return true;
    }

    // Temporal Time-Consistent Consensus:
    if (prevCand && prevCand.key === topKey) {
      const dtPos = top.posSec - prevCand.posSec;
      const dtWall = (Date.now() - prevCand.ts) / 1000;
      if (dtWall >= 0.4 && dtWall <= 3.0 && dtPos >= -0.3 && dtPos <= dtWall + 1.8) {
        if (top.score >= 16 && ratio >= 1.20) return true;
      }
    }

    if (modeHint === 'final') {
      return (top.score >= 20 && ratio >= 1.22) || (sameCd && top.score >= 15 && ratio >= 1.15);
    }
    if (modeHint === 'fast') {
      return (top.score >= 21 && ratio >= 1.48)
        || (top.score >= 28 && ratio >= 1.36)
        || (sameCd && top.score >= 16 && ratio >= 1.28);
    }
    return (top.score >= 26 && ratio >= 1.42)
      || (top.score >= 38 && ratio >= 1.32)
      || (sameCd && top.score >= 20 && ratio >= 1.22);
  }

  // Seamless cross-CD page swap (keeps mic alive during continuous auto-follow!)
  const pageHtmlCache = {};
  let currentSlug = (function () {
    const m = window.location.pathname.match(/\/(cd\d+)\.html$/);
    return m ? m[1] : 'index';
  })();

  async function navigateSeamless(slug, trackNum) {
    const targetId = `track-${trackNum}`;
    if (currentSlug !== slug) {
      let docHtml = pageHtmlCache[slug];
      if (!docHtml) {
        const r = await fetch(`./${slug}.html`);
        if (!r.ok) { window.location.href = `./${slug}.html#${targetId}`; return; }
        docHtml = await r.text();
        pageHtmlCache[slug] = docHtml;
      }
      const parser = new DOMParser();
      const parsed = parser.parseFromString(docHtml, 'text/html');
      const newContainer = parsed.querySelector('.container');
      const curContainer = document.querySelector('.container');
      if (newContainer && curContainer) {
        curContainer.replaceWith(newContainer);
        document.title = parsed.title || document.title;
        const navBack = document.querySelector('.topbar .nav-back');
        if (navBack && navBack.tagName !== 'A') {
          const a = document.createElement('a');
          a.className = 'nav-back';
          a.href = './index.html';
          a.textContent = '‹ 全部 CD 目录';
          navBack.replaceWith(a);
        }
        currentSlug = slug;
        try {
          window.history.replaceState(null, '', `./${slug}.html#${targetId}`);
        } catch (_) {}
      }
    } else {
      try { window.location.hash = targetId; } catch (_) {}
    }
    document.querySelectorAll('.track-card.af-highlight').forEach(el => el.classList.remove('af-highlight'));
    const el = document.getElementById(targetId);
    if (el) {
      el.classList.add('af-highlight');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const STYLE_CSS = `
    .shazam-btn-top {
      border: none;
      background: #8c3b2b;
      color: #fff;
      padding: 6px 11px;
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
    .shazam-btn-top.af-on {
      background: #1f8b4c;
      box-shadow: 0 2px 10px rgba(31, 139, 76, 0.35);
    }
    .shazam-btn-top:active { transform: scale(0.96); }
    .shazam-banner-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
    }
    .shazam-banner {
      border: none;
      background: linear-gradient(135deg, #8c3b2b, #c85a32);
      color: #fff;
      border-radius: 16px;
      padding: 14px 15px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      text-align: left;
      box-shadow: 0 6px 18px rgba(140, 59, 43, 0.2);
    }
    .shazam-banner.af-banner {
      background: linear-gradient(135deg, #1f7a4c, #2f9e66);
      box-shadow: 0 6px 18px rgba(31, 122, 76, 0.2);
    }
    .shazam-banner:active { transform: scale(0.98); }
    .shazam-banner-title { font-size: 0.98em; font-weight: 700; }
    .shazam-banner-sub { font-size: 0.74em; opacity: 0.92; margin-top: 2px; line-height: 1.35; }
    .shazam-banner-ico {
      width: 38px; height: 38px; border-radius: 50%;
      background: rgba(255,255,255,0.22);
      display: flex; align-items: center; justify-content: center;
      font-size: 19px; flex-shrink: 0;
    }
    .track-card.af-highlight {
      border-color: #1f8b4c !important;
      box-shadow: 0 0 0 3px rgba(31, 139, 76, 0.24) !important;
      background: #f5fbf7 !important;
    }
    .af-dock {
      position: fixed; left: 12px; right: 12px; bottom: 14px; z-index: 950;
      max-width: 660px; margin: 0 auto;
      background: rgba(24, 34, 28, 0.94);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      color: #fff;
      border-radius: 16px;
      padding: 11px 14px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.28);
      display: none; align-items: center; justify-content: space-between; gap: 10px;
    }
    .af-dock.show { display: flex; }
    .af-dot {
      width: 10px; height: 10px; border-radius: 50%; background: #4ade80;
      flex-shrink: 0; animation: afBlink 1.4s infinite ease-in-out;
    }
    @keyframes afBlink { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
    .af-info { flex: 1; min-width: 0; font-size: 13.5px; line-height: 1.35; }
    .af-sub { font-size: 11.5px; opacity: 0.78; margin-top: 2px; }
    .af-stop {
      border: none; background: rgba(255,255,255,0.18); color: #fff;
      padding: 6px 12px; border-radius: 99px; font-size: 12.5px; font-weight: 700;
      cursor: pointer; flex-shrink: 0;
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
    .af-lr-btn {
      border: none; background: rgba(74, 222, 128, 0.22); color: #bbf7d0;
      padding: 6px 11px; border-radius: 99px; font-size: 12.5px; font-weight: 700;
      cursor: pointer; flex-shrink: 0; white-space: nowrap;
    }

    /* Full-Screen Living Room Hi-Fi Companion Stage */
    .lr-stage {
      position: fixed; inset: 0; z-index: 1200;
      --lr-accent: #8c3b2b;
      --lr-fs: 21px;
      background:
        radial-gradient(circle at 18% 22%, color-mix(in srgb, var(--lr-accent) 42%, transparent), transparent 55%),
        radial-gradient(circle at 82% 78%, color-mix(in srgb, var(--lr-accent) 26%, transparent), transparent 55%),
        #0d0f14;
      color: #f5f5f7;
      display: none; flex-direction: column;
      overflow: hidden;
      transition: background 0.8s ease;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif;
    }
    .lr-stage.open { display: flex; }
    .lr-top {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: max(26px, calc(env(safe-area-inset-top) + 12px)) 20px 12px;
      border-bottom: 1px solid rgba(255,255,255,0.08);
      flex-shrink: 0;
    }
    @media (min-width: 820px) {
      .lr-top { padding: max(38px, calc(env(safe-area-inset-top) + 22px)) 28px 14px; }
    }
    .lr-pill {
      display: inline-flex; align-items: center; gap: 8px;
      background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.1);
      padding: 6px 13px; border-radius: 99px; font-size: 13px; font-weight: 600;
      color: rgba(255,255,255,0.92); min-width: 0;
    }
    .lr-pill-txt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lr-ctrls { display: flex; align-items: center; gap: 7px; flex-shrink: 0; }
    .lr-btn {
      border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.08);
      color: #fff; padding: 6px 11px; border-radius: 99px;
      font-size: 12.5px; font-weight: 600; cursor: pointer;
    }
    .lr-btn:active { transform: scale(0.95); }
    .lr-btn.exit { background: rgba(255, 90, 90, 0.22); border-color: rgba(255, 110, 110, 0.35); }
    .lr-body {
      flex: 1; min-height: 0;
      display: grid; grid-template-columns: 1fr;
      gap: 20px; padding: 20px 22px max(22px, env(safe-area-inset-bottom));
      overflow-y: auto; -webkit-overflow-scrolling: touch;
      max-width: 1280px; width: 100%; margin: 0 auto;
    }
    @media (min-width: 820px) {
      .lr-body {
        grid-template-columns: minmax(300px, 40%) 1fr;
        gap: 36px; padding: 28px 40px 32px;
        overflow: hidden;
      }
      .lr-left { display: flex; flex-direction: column; justify-content: center; overflow-y: auto; }
      .lr-right { overflow-y: auto; padding-right: 10px; }
    }
    .lr-disc-wrap {
      display: flex; align-items: center; gap: 18px; margin-bottom: 16px;
    }
    @media (min-width: 820px) {
      .lr-disc-wrap { flex-direction: column; align-items: flex-start; gap: 20px; }
    }
    .lr-disc {
      width: 96px; height: 96px; border-radius: 50%; flex-shrink: 0;
      background:
        radial-gradient(circle at center, #111318 0 11%, var(--lr-accent) 11% 36%, #1e2028 36% 38%, #14161c 38% 100%);
      box-shadow: 0 14px 38px rgba(0,0,0,0.6), 0 0 calc(20px + var(--lr-glow, 0px)) color-mix(in srgb, var(--lr-accent) 45%, transparent), inset 0 0 0 2px rgba(255,255,255,0.14);
      position: relative; display: flex; align-items: center; justify-content: center;
      overflow: hidden;
      animation: lrSpin 20s linear infinite;
    }
    .lr-viz {
      display: flex; align-items: flex-end; gap: 4px; height: 24px;
      margin-top: 12px; opacity: 0.9;
    }
    .lr-viz-bar {
      flex: 1; min-height: 3px; height: 4px; border-radius: 99px;
      background: linear-gradient(to top, color-mix(in srgb, var(--lr-accent) 75%, #fff), rgba(255,255,255,0.92));
      transition: height 0.09s ease-out;
    }
    @media (min-width: 820px) {
      .lr-disc { width: 224px; height: 224px; }
    }
    .lr-disc-art {
      position: absolute; inset: 14%; width: 72%; height: 72%;
      border-radius: 50%; object-fit: cover; z-index: 1;
      box-shadow: 0 0 0 3px rgba(17,19,24,0.85), 0 0 0 5px rgba(255,255,255,0.12);
      display: none;
    }
    .lr-disc-art.show { display: block; }
    .lr-disc-hole {
      position: absolute; width: 14%; height: 14%; border-radius: 50%;
      background: #101218; z-index: 3;
      box-shadow: 0 0 0 2px rgba(255,255,255,0.22);
    }
    .lr-disc::after {
      content: ""; position: absolute; inset: 4px; border-radius: 50%;
      background: conic-gradient(from 30deg, transparent 0 40deg, rgba(255,255,255,0.12) 65deg, transparent 95deg 220deg, rgba(255,255,255,0.09) 245deg, transparent 275deg);
      pointer-events: none;
    }
    .lr-disc-tag {
      position: relative; z-index: 2; font-size: 11px; font-weight: 800;
      color: rgba(255,255,255,0.92); letter-spacing: 0.04em;
      text-shadow: 0 1px 4px rgba(0,0,0,0.6);
    }
    @media (min-width: 820px) { .lr-disc-tag { font-size: 16px; } }
    @keyframes lrSpin { to { transform: rotate(360deg); } }
    .lr-meta-col { min-width: 0; }
    .lr-cd-badge {
      display: inline-block; font-size: 12.5px; font-weight: 700;
      color: rgba(255,255,255,0.88);
      background: color-mix(in srgb, var(--lr-accent) 55%, rgba(255,255,255,0.12));
      padding: 4px 11px; border-radius: 99px; margin-bottom: 8px;
    }
    .lr-song-cn {
      font-size: clamp(24px, 4.4vw, 42px); font-weight: 800; line-height: 1.22;
      letter-spacing: -0.02em; color: #fff; margin: 0;
    }
    .lr-song-en {
      font-size: clamp(13px, 1.8vw, 17px); color: rgba(255,255,255,0.62);
      margin-top: 4px;
    }
    .lr-desc-box {
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.09);
      border-radius: 16px; padding: 14px 16px; margin-top: 14px;
      font-size: 15px; line-height: 1.7; color: rgba(255,255,255,0.86);
    }
    .lr-desc-label {
      font-size: 11.5px; font-weight: 700; letter-spacing: 0.06em;
      color: rgba(255,255,255,0.5); margin-bottom: 6px; text-transform: uppercase;
    }
    .lr-right {
      background: rgba(255,255,255,0.045); border: 1px solid rgba(255,255,255,0.08);
      border-radius: 20px; padding: 20px 22px;
    }
    .lr-lyric-text {
      white-space: pre-wrap; word-break: break-word;
      font-size: var(--lr-fs); line-height: 1.9; font-weight: 500;
      color: rgba(255,255,255,0.93); margin: 0;
    }
    .lr-prog-wrap {
      margin-top: 14px; display: none;
    }
    .lr-prog-bg {
      height: 5px; background: rgba(255,255,255,0.14); border-radius: 99px; overflow: hidden;
    }
    .lr-prog-fill {
      height: 100%; width: 0%; background: linear-gradient(90deg, #fff, color-mix(in srgb, var(--lr-accent) 40%, #fff));
      border-radius: 99px; transition: width 0.35s linear;
    }
    .lr-prog-times {
      display: flex; justify-content: space-between; font-size: 12px;
      color: rgba(255,255,255,0.62); margin-top: 5px; font-variant-numeric: tabular-nums;
    }
    .lr-line {
      font-size: var(--lr-fs); line-height: 1.75; padding: 5px 0;
      color: rgba(255,255,255,0.44); font-weight: 500;
      transition: color 0.35s ease, transform 0.35s ease, opacity 0.35s ease;
      transform-origin: left center;
    }
    .lr-line.near { color: rgba(255,255,255,0.72); }
    .lr-line.active {
      color: #ffffff; font-weight: 700; transform: scale(1.03);
      text-shadow: 0 2px 14px rgba(255,255,255,0.22);
    }
    .lr-quotes { margin-bottom: 18px; padding-bottom: 14px; border-bottom: 1px solid rgba(255,255,255,0.1); }
    .lr-q-item { margin-bottom: 10px; }
    .lr-q-en { font-size: 0.86em; color: rgba(255,255,255,0.62); font-style: italic; }
    .lr-q-cn { font-size: 0.96em; color: #fff; font-weight: 600; margin-top: 2px; }
    .lr-fade { animation: lrFadeIn 0.45s ease; }
    @keyframes lrFadeIn { from { opacity: 0.15; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
    .lr-banner-btn {
      width: 100%; border: none; margin-bottom: 14px;
      background: linear-gradient(135deg, #161923, #2b2129);
      color: #fff; border-radius: 16px; padding: 13px 16px;
      cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 10px;
      text-align: left; box-shadow: 0 6px 20px rgba(15, 18, 28, 0.22);
    }
    .lr-banner-btn:active { transform: scale(0.985); }
  `;

  function injectUI() {
    const st = document.createElement('style');
    st.textContent = STYLE_CSS;
    document.head.appendChild(st);

    // Modal for one-shot recognition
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

    // Floating dock for continuous auto-follow mode
    const afDock = document.createElement('div');
    afDock.className = 'af-dock';
    afDock.id = 'afDock';
    afDock.innerHTML = `
      <span class="af-dot"></span>
      <div class="af-info">
        <div id="afStatus">自动跟歌监听中…</div>
        <div id="afSub" class="af-sub">保持亮屏，换歌后自动跳转并高亮曲目</div>
      </div>
      <button id="afLrBtn" class="af-lr-btn" type="button">📺 客厅屏</button>
      <button id="afStopBtn" class="af-stop" type="button">停止</button>
    `;
    document.body.appendChild(afDock);

    // Full-screen Living Room Companion Stage
    const lrStage = document.createElement('div');
    lrStage.className = 'lr-stage';
    lrStage.id = 'lrStage';
    lrStage.innerHTML = `
      <div class="lr-top">
        <div class="lr-pill">
          <span class="af-dot"></span>
          <span id="lrPillTxt" class="lr-pill-txt">客厅自动跟歌中 · 换歌自动切页</span>
        </div>
        <div class="lr-ctrls">
          <button id="lrFsDown" class="lr-btn" type="button" title="缩小歌词">A-</button>
          <button id="lrFsUp" class="lr-btn" type="button" title="放大歌词">A+</button>
          <button id="lrFullBtn" class="lr-btn" type="button">全屏</button>
          <button id="lrExitBtn" class="lr-btn exit" type="button">退出</button>
        </div>
      </div>
      <div class="lr-body">
        <div class="lr-left">
          <div class="lr-disc-wrap">
            <div class="lr-disc">
              <img id="lrDiscArt" class="lr-disc-art" alt="" />
              <span id="lrDiscTag" class="lr-disc-tag">CD</span>
              <span class="lr-disc-hole"></span>
            </div>
            <div class="lr-meta-col">
              <div id="lrCdBadge" class="lr-cd-badge">等待音乐响起…</div>
              <h2 id="lrSongCn" class="lr-song-cn">客厅 CD 伴侣屏</h2>
              <div id="lrSongEn" class="lr-song-en">将手机或 iPad 立在音箱旁，播放 CD 后 1.5～3 秒自动显示曲目与歌词</div>
            </div>
          </div>
          <div id="lrDescBox" class="lr-desc-box" style="display:none;">
            <div class="lr-desc-label">曲目赏析</div>
            <div id="lrDescTxt"></div>
          </div>
          <div id="lrViz" class="lr-viz" aria-hidden="true">${'<span class="lr-viz-bar"></span>'.repeat(18)}</div>
          <div id="lrProgWrap" class="lr-prog-wrap">
            <div class="lr-prog-bg"><div id="lrProgFill" class="lr-prog-fill"></div></div>
            <div class="lr-prog-times"><span id="lrTimeCur">00:00</span><span id="lrTimeTot">00:00</span></div>
          </div>
        </div>
        <div id="lrRight" class="lr-right">
          <div id="lrRightLabel" class="lr-desc-label">完整歌词 / 唱片故事</div>
          <div id="lrQuotes" class="lr-quotes" style="display:none;"></div>
          <div id="lrLyricText" class="lr-lyric-text">正在聆听客厅音响……\n\n• 保持手机/iPad 亮屏，换歌后约 1.5～3 秒自动切换曲目与歌词\n• 支持夜间极小音量与嘈杂客厅环境\n• 点击右上角 A- / A+ 可随时调节大字号</div>
        </div>
      </div>
    `;
    document.body.appendChild(lrStage);

    let lrFontSize = parseInt(localStorage.getItem('cd_lr_fs') || '21', 10);
    function applyLrFs() {
      lrFontSize = Math.max(15, Math.min(34, lrFontSize));
      lrStage.style.setProperty('--lr-fs', lrFontSize + 'px');
      localStorage.setItem('cd_lr_fs', String(lrFontSize));
    }
    applyLrFs();
    document.getElementById('lrFsDown').onclick = () => { lrFontSize -= 2; applyLrFs(); };
    document.getElementById('lrFsUp').onclick = () => { lrFontSize += 2; applyLrFs(); };
    document.getElementById('lrFullBtn').onclick = () => {
      try {
        if (!document.fullscreenElement && lrStage.requestFullscreen) lrStage.requestFullscreen();
        else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      } catch (_) {}
    };
    document.getElementById('lrExitBtn').onclick = () => {
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (_) {}
      lrStage.classList.remove('open');
      document.body.style.overflow = '';
    };
    document.getElementById('afLrBtn').onclick = () => openLivingRoomStage();

    // Wireless CD playback clock & synced lyric scrolling state
    let lrPlaySec = 0;
    let lrPlayDur = 0;
    let lrPlaySyncedAt = 0;
    let lrHasExactLrc = false;
    let lrLyricLines = [];
    let lrLyricTimes = []; // Per-line start timestamp in seconds (LRC exact OR character-weighted estimate)
    let lrActiveLineIdx = -1;
    let lrManualScrollUntil = 0;
    let lrClockTimer = null;

    // Live audio-reactive Hi-Fi spectrum bars (18 bars)
    const lrVizBars = Array.from(document.querySelectorAll('#lrViz .lr-viz-bar'));
    const lrVizSmooth = new Float32Array(18);
    let lrLastVizTs = 0;

    function updateLrVisualizer(pcmFloat) {
      if (!lrStage.classList.contains('open') || !lrVizBars.length) return;
      const now = Date.now();
      if (now - lrLastVizTs < 70) return;
      lrLastVizTs = now;
      const len = pcmFloat.length;
      const step = Math.max(1, Math.floor(len / 18));
      let totalE = 0;
      for (let b = 0; b < 18; b++) {
        let sum = 0;
        const s = b * step;
        const e = Math.min(len, s + step);
        for (let i = s; i < e; i += 4) sum += Math.abs(pcmFloat[i]);
        const avg = sum / Math.max(1, (e - s) / 4);
        // Log-scaled boost so quiet night playback still breathes gracefully
        const level = Math.min(1, Math.log1p(avg * 90) / Math.log1p(14));
        const shaped = level * (0.65 + 0.35 * Math.sin((b + 1) / 19 * Math.PI));
        lrVizSmooth[b] = lrVizSmooth[b] * 0.45 + shaped * 0.55;
        totalE += lrVizSmooth[b];
        lrVizBars[b].style.height = Math.max(3, Math.round(lrVizSmooth[b] * 24)) + 'px';
      }
      const glowPx = Math.round((totalE / 18) * 34);
      lrStage.style.setProperty('--lr-glow', glowPx + 'px');
    }

    document.getElementById('lrRight').addEventListener('touchstart', () => { lrManualScrollUntil = Date.now() + 7000; }, { passive: true });
    document.getElementById('lrRight').addEventListener('wheel', () => { lrManualScrollUntil = Date.now() + 7000; }, { passive: true });

    function fmtMMSS(s) {
      s = Math.max(0, Math.floor(s || 0));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }
    function parseMMSS(str) {
      const m = String(str || '').match(/(\d{1,2}):(\d{2})/);
      return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : 240;
    }

    function updateLrSyncUI() {
      if (!lrPlayDur || !lrPlaySyncedAt) return;
      const nowSec = Math.min(lrPlayDur, lrPlaySec + (Date.now() - lrPlaySyncedAt) / 1000);
      document.getElementById('lrTimeCur').textContent = fmtMMSS(nowSec);
      document.getElementById('lrTimeTot').textContent = fmtMMSS(lrPlayDur);
      document.getElementById('lrProgFill').style.width = Math.min(100, (nowSec / Math.max(1, lrPlayDur)) * 100).toFixed(1) + '%';

      if (lrLyricLines.length > 0 && lrLyricTimes.length === lrLyricLines.length) {
        // Exact LRC needs only +0.45s mic/scroll lead; plain-text estimate uses +2.2s
        const effSec = nowSec + (lrHasExactLrc ? 0.45 : 2.2);
        let idx = 0;
        for (let i = 0; i < lrLyricTimes.length; i++) {
          if (effSec >= lrLyricTimes[i]) idx = i;
          else break;
        }
        if (idx !== lrActiveLineIdx) {
          lrActiveLineIdx = idx;
          for (let i = 0; i < lrLyricLines.length; i++) {
            const el = lrLyricLines[i];
            el.classList.toggle('active', i === idx);
            el.classList.toggle('near', Math.abs(i - idx) === 1);
          }
          if (lrStage.classList.contains('open') && Date.now() > lrManualScrollUntil) {
            const panel = document.getElementById('lrRight');
            const targetEl = lrLyricLines[idx];
            if (panel && targetEl) {
              const targetTop = targetEl.offsetTop - panel.clientHeight * 0.36;
              panel.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
            }
          }
        }
      }
    }

    function updateLrPlaybackPos(posSec, snap) {
      if (typeof posSec !== 'number' || isNaN(posSec)) return;
      if (!snap && lrPlaySyncedAt > 0) {
        const curEst = lrPlaySec + (Date.now() - lrPlaySyncedAt) / 1000;
        const diff = posSec - curEst;
        // Blend small ±1.5s jitter smoothly so active lyric line never stutters backwards; snap on real CD seek!
        lrPlaySec = (Math.abs(diff) <= 1.5) ? (curEst + diff * 0.45) : posSec;
      } else {
        lrPlaySec = posSec;
      }
      lrPlaySyncedAt = Date.now();
      if (!lrClockTimer) {
        lrClockTimer = setInterval(updateLrSyncUI, 250);
      }
      updateLrSyncUI();
    }

    function syncLivingRoomTrack(trackMeta, posSec) {
      if (!trackMeta) return;
      lrStage.style.setProperty('--lr-accent', trackMeta.color || '#8c3b2b');
      const discArt = document.getElementById('lrDiscArt');
      const discTag = document.getElementById('lrDiscTag');
      if (discArt) {
        discArt.onload = () => { discArt.classList.add('show'); if (discTag) discTag.style.display = 'none'; };
        discArt.onerror = () => { discArt.classList.remove('show'); if (discTag) discTag.style.display = ''; };
        discArt.src = `./covers/${trackMeta.slug}.jpg`;
      }
      if (discTag) discTag.textContent = trackMeta.cd_num || 'CD';
      document.getElementById('lrCdBadge').textContent = `${trackMeta.cd_num} · 第 ${trackMeta.num} 首 · ${trackMeta.cd_title}`;
      document.getElementById('lrSongCn').textContent = trackMeta.cn;
      document.getElementById('lrSongEn').textContent = trackMeta.en || '';
      document.getElementById('lrPillTxt').textContent = `正在聆听 · ${trackMeta.cd_num} #${trackMeta.num}《${trackMeta.cn}》`;

      // Extract rich description, duration, quotes & full lyrics straight from the seamlessly loaded CD DOM
      const card = document.getElementById(`track-${trackMeta.num}`);
      const durTxt = card ? (card.querySelector('.track-dur')?.textContent || '') : '';
      lrPlayDur = parseMMSS(durTxt);
      document.getElementById('lrProgWrap').style.display = 'block';

      const descEl = card ? card.querySelector('.track-desc') : null;
      const descTxt = descEl ? descEl.textContent.trim() : '';
      const descBox = document.getElementById('lrDescBox');
      if (descTxt) {
        descBox.style.display = '';
        document.getElementById('lrDescTxt').textContent = descTxt;
      } else {
        descBox.style.display = 'none';
      }

      const qBox = document.getElementById('lrQuotes');
      const quoteItems = card ? Array.from(card.querySelectorAll('.quote-item')) : [];
      if (quoteItems.length) {
        qBox.style.display = '';
        qBox.innerHTML = quoteItems.map(qi => {
          const en = qi.querySelector('.quote-en')?.textContent || '';
          const cn = qi.querySelector('.quote-cn')?.textContent || '';
          return `<div class="lr-q-item"><div class="lr-q-en">${en}</div><div class="lr-q-cn">${cn}</div></div>`;
        }).join('');
      } else {
        qBox.style.display = 'none';
        qBox.innerHTML = '';
      }

      const lrcTpl = card ? card.querySelector('template.lrc-data') : null;
      const fullLyrEl = card ? card.querySelector('.full-lyric-text') : null;
      const lyrSourceText = (lrcTpl && lrcTpl.content && lrcTpl.content.textContent.trim())
        ? lrcTpl.content.textContent.trim()
        : (fullLyrEl ? fullLyrEl.textContent.trim() : '');
      const lyrEl = document.getElementById('lrLyricText');
      const rLabel = document.getElementById('lrRightLabel');
      const rightPanel = document.getElementById('lrRight');
      lrLyricLines = [];
      lrLyricTimes = [];
      lrHasExactLrc = false;
      lrActiveLineIdx = -1;
      if (lyrSourceText) {
        lyrEl.innerHTML = '';
        const rawLines = lyrSourceText.split('\n');
        const lrcRe = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
        const weights = [];
        for (const ln of rawLines) {
          const trimmed = ln.trim();
          if (!trimmed) {
            const sp = document.createElement('div');
            sp.style.height = '10px';
            lyrEl.appendChild(sp);
            continue;
          }
          const m = trimmed.match(lrcRe);
          if (m) {
            const lineTxt = (m[4] || '').trim();
            if (!lineTxt) continue;
            lrHasExactLrc = true;
            const ts = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + (m[3] ? parseInt(m[3].padEnd(3, '0'), 10) / 1000 : 0);
            const div = document.createElement('div');
            div.className = 'lr-line';
            div.textContent = lineTxt;
            lrLyricLines.push(div);
            lrLyricTimes.push(ts);
            lyrEl.appendChild(div);
          } else {
            const div = document.createElement('div');
            div.className = 'lr-line';
            div.textContent = trimmed;
            lrLyricLines.push(div);
            weights.push(Math.max(4, Math.min(48, trimmed.length * 0.75 + 4)));
            lyrEl.appendChild(div);
          }
        }
        if (lrHasExactLrc) {
          rLabel.textContent = '🎵 逐句毫秒同步歌词 · 无线锁相 CD 机';
        } else {
          rLabel.textContent = '🎵 完整歌词（无线实时跟随 CD 机进度）';
          if (weights.length === lrLyricLines.length) {
            const vocalStart = Math.min(9, lrPlayDur * 0.06);
            const vocalEnd = Math.max(vocalStart + 10, lrPlayDur - Math.min(12, lrPlayDur * 0.07));
            const span = vocalEnd - vocalStart;
            const totalW = weights.reduce((a, b) => a + b, 0) || 1;
            let acc = 0;
            for (let i = 0; i < weights.length; i++) {
              lrLyricTimes.push(vocalStart + (acc / totalW) * span);
              acc += weights[i];
            }
          }
        }
      } else {
        const introTexts = Array.from(document.querySelectorAll('.intro-card .intro-block'))
          .map(b => {
            const lb = b.querySelector('.intro-label')?.textContent?.trim() || '';
            const tx = b.querySelector('.intro-text')?.textContent?.trim() || '';
            return lb && tx ? `【${lb}】\n${tx}` : tx;
          }).filter(Boolean);
        rLabel.textContent = '🎻 唱片背景与聆听赏析（纯音乐）';
        lyrEl.textContent = introTexts.length ? introTexts.join('\n\n') : (descTxt || '请静静享受这段无损音乐。');
      }
      rightPanel.scrollTop = 0;
      rightPanel.classList.remove('lr-fade');
      void rightPanel.offsetWidth;
      rightPanel.classList.add('lr-fade');
      updateLrPlaybackPos(posSec || 0, true);
    }

    function openLivingRoomStage() {
      lrStage.classList.add('open');
      document.body.style.overflow = 'hidden';
      if (mode !== 'autofollow') {
        toggleAutoFollow(true);
      }
    }

    let activeStream = null;
    let activeCtx = null;
    let activeProc = null;
    let activeGain = null;
    let activeTimer = null;
    let jumpTimer = null;
    let wakeLock = null;
    let mode = 'idle'; // idle | once | autofollow
    let lastAutoKey = null;

    async function acquireWakeLock() {
      try {
        if ('wakeLock' in navigator && !wakeLock) {
          wakeLock = await navigator.wakeLock.request('screen');
        }
      } catch (_) {}
    }

    function releaseWakeLock() {
      try { if (wakeLock) { wakeLock.release(); wakeLock = null; } } catch (_) {}
    }

    function stopAllAudio() {
      mode = 'idle';
      if (activeTimer) { clearInterval(activeTimer); activeTimer = null; }
      if (jumpTimer) { clearTimeout(jumpTimer); jumpTimer = null; }
      try { if (activeProc) activeProc.disconnect(); } catch (_) {}
      try { if (activeGain) activeGain.disconnect(); } catch (_) {}
      try { if (activeCtx) activeCtx.close(); } catch (_) {}
      try { if (activeStream) activeStream.getTracks().forEach(t => t.stop()); } catch (_) {}
      activeProc = null; activeGain = null; activeCtx = null; activeStream = null;
      releaseWakeLock();
      document.getElementById('szOrb').classList.remove('listening');
      afDock.classList.remove('show');
      document.querySelectorAll('[data-autofollow-trigger]').forEach(b => b.classList.remove('af-on'));
    }

    function closeModal() {
      if (mode === 'once') stopAllAudio();
      mask.classList.remove('open');
    }

    document.getElementById('szClose').onclick = closeModal;
    mask.onclick = (e) => { if (e.target === mask) closeModal(); };
    document.getElementById('szRetry').onclick = () => startOnce();
    document.getElementById('afStopBtn').onclick = () => stopAllAudio();

    async function openMicStream() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('当前浏览器不支持麦克风，请用 Safari 或微信打开本网页');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') await ctx.resume();
      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const gain = ctx.createGain();
      gain.gain.value = 0; // Zero output to prevent feedback
      src.connect(proc);
      proc.connect(gain);
      gain.connect(ctx.destination);
      return { stream, ctx, proc, gain };
    }

    function showOnceResult(ranked, modeHint) {
      if (!isConfidentHit(ranked, modeHint)) return false;
      const top = ranked[0];
      const second = ranked[1];

      stopAllAudio();
      const t = top.track;
      const targetUrl = `./${t.slug}.html#track-${t.num}`;
      document.getElementById('szOrb').textContent = '🎵';
      document.getElementById('szTitle').textContent = '秒速命中！';
      document.getElementById('szMsg').textContent = `${t.cd_num} · 第 ${t.num} 首《${t.cn}》`;
      document.getElementById('szMeter').style.width = '100%';
      let altHtml = '';
      if (second && second.score >= 20 && (second.track.slug !== t.slug || second.track.num !== t.num)) {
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
        navigateSeamless(t.slug, t.num);
      }, 150);
      return true;
    }

    async function startOnce() {
      stopAllAudio();
      mode = 'once';
      mask.classList.add('open');
      const orb = document.getElementById('szOrb');
      const title = document.getElementById('szTitle');
      const msg = document.getElementById('szMsg');
      const meter = document.getElementById('szMeter');
      const resBox = document.getElementById('szResult');
      const retryBtn = document.getElementById('szRetry');
      orb.textContent = '🎤';
      title.textContent = '准备听歌识曲…';
      msg.textContent = '正在准备麦克风与 V3 声纹库…';
      meter.style.width = '5%';
      resBox.innerHTML = '';
      retryBtn.style.display = 'none';

      try {
        const [db, mic] = await Promise.all([
          loadDB((txt) => { msg.textContent = txt; }),
          openMicStream()
        ]);
        if (mode !== 'once') {
          mic.stream.getTracks().forEach(t => t.stop());
          mic.ctx.close();
          return;
        }
        activeStream = mic.stream; activeCtx = mic.ctx; activeProc = mic.proc; activeGain = mic.gain;

        const chunks = [];
        let latestRms = 0;
        mic.proc.onaudioprocess = (ev) => {
          if (mode !== 'once') return;
          const inp = ev.inputBuffer.getChannelData(0);
          chunks.push(new Float32Array(inp));
          let s = 0;
          for (let i = 0; i < inp.length; i += 8) s += inp[i] * inp[i];
          latestRms = Math.sqrt(s / (inp.length / 8));
        };

        orb.classList.add('listening');
        title.textContent = '正在极速听歌识曲…';
        const startTime = Date.now();
        const MAX_MS = 10000;
        const checkpoints = [1300, 2000, 2700, 3500, 4500, 6000, 7800];
        let nextCp = 0;
        let oncePrevCand = null;

        activeTimer = setInterval(() => {
          if (mode !== 'once') return;
          const elapsed = Date.now() - startTime;
          meter.style.width = Math.min(98, Math.round((elapsed / MAX_MS) * 100)) + '%';
          msg.textContent = (elapsed > 1500 && latestRms < 0.0004)
            ? '音量极小，已开启夜间高灵敏度增益，请稍候…'
            : `V4 极速识别中（已听 ${(elapsed / 1000).toFixed(1)} 秒）…`;

          if (nextCp < checkpoints.length && elapsed >= checkpoints[nextCp]) {
            const cpMs = checkpoints[nextCp];
            nextCp++;
            const s8 = downsampleChunksTo8k(chunks, mic.ctx.sampleRate);
            const ranked = matchHashes(extractQueryHashes(s8), db, s8.length / SR);
            const hint = cpMs <= 2800 ? 'fast' : 'deep';
            if (isConfidentHit(ranked, hint, oncePrevCand) && showOnceResult(ranked, 'final')) return;
            if (ranked.length) {
              oncePrevCand = { key: `${ranked[0].track.slug}#${ranked[0].track.num}`, posSec: ranked[0].posSec, ts: Date.now() };
            }
          }
          if (elapsed >= MAX_MS) {
            const s8 = downsampleChunksTo8k(chunks, mic.ctx.sampleRate);
            const ranked = matchHashes(extractQueryHashes(s8), db, s8.length / SR);
            if (!showOnceResult(ranked, 'final')) {
              stopAllAudio();
              orb.textContent = '🤔';
              title.textContent = '暂时没听清楚这首歌';
              msg.textContent = '请把手机靠近音箱一点、避开说话声再重试（仅支持家里收藏的 17 张 CD）';
              meter.style.width = '0%';
              retryBtn.style.display = '';
            }
          }
        }, 150);
      } catch (err) {
        stopAllAudio();
        orb.textContent = '⚠️';
        title.textContent = '无法启动听歌识曲';
        msg.textContent = (err && err.name === 'NotAllowedError')
          ? '请先在浏览器弹窗中允许使用麦克风权限，然后再点重试。'
          : (err && err.message ? err.message : '麦克风启动失败，请重试');
        retryBtn.style.display = '';
      }
    }

    async function toggleAutoFollow(forceStart) {
      if (mode === 'autofollow' && !forceStart) {
        stopAllAudio();
        return;
      }
      if (mode === 'autofollow' && forceStart) return;
      stopAllAudio();
      mode = 'autofollow';
      lastAutoKey = null;
      afDock.classList.add('show');
      document.querySelectorAll('[data-autofollow-trigger]').forEach(b => b.classList.add('af-on'));
      const statusEl = document.getElementById('afStatus');
      const subEl = document.getElementById('afSub');
      const lrPill = document.getElementById('lrPillTxt');
      statusEl.textContent = '正在启动自动跟歌模式…';
      subEl.textContent = '首次加载声纹库并打开麦克风…';
      if (lrPill) lrPill.textContent = '正在启动客厅自动跟歌…';

      try {
        const [db, mic] = await Promise.all([
          loadDB((txt) => {
            subEl.textContent = txt;
            if (lrPill) lrPill.textContent = txt;
          }),
          openMicStream()
        ]);
        if (mode !== 'autofollow') {
          mic.stream.getTracks().forEach(t => t.stop());
          mic.ctx.close();
          return;
        }
        activeStream = mic.stream; activeCtx = mic.ctx; activeProc = mic.proc; activeGain = mic.gain;
        acquireWakeLock();

        // Maintain rolling 11-second buffer (supports quiet night & noisy living room fallback)
        const rolling = [];
        const maxSamples = Math.ceil(mic.ctx.sampleRate * 11.0);
        let rollingLen = 0;
        let latestRms = 0;

        mic.proc.onaudioprocess = (ev) => {
          if (mode !== 'autofollow') return;
          const inp = ev.inputBuffer.getChannelData(0);
          const copy = new Float32Array(inp);
          rolling.push(copy);
          rollingLen += copy.length;
          while (rollingLen > maxSamples && rolling.length > 1) {
            rollingLen -= rolling.shift().length;
          }
          let s = 0;
          for (let i = 0; i < inp.length; i += 16) s += inp[i] * inp[i];
          latestRms = Math.sqrt(s / (inp.length / 16));
          updateLrVisualizer(inp);
        };

        statusEl.textContent = '🔄 自动跟歌监听中…';
        subEl.textContent = '把手机亮屏放在音箱旁，换歌后自动跳转定位';
        if (lrPill) lrPill.textContent = '客厅自动跟歌中 · 等待音乐响起…';

        let afPrevCand = null;
        let afTickCount = 0;

        activeTimer = setInterval(async () => {
          if (mode !== 'autofollow') return;
          if (rollingLen < mic.ctx.sampleRate * 1.6) return;
          if (latestRms < 0.0002) return; // Only skip dead silence; allow quiet night playback!
          afTickCount++;

          // Compute expected next track key if current song is near/past its end
          let nextExpectedKey = null;
          if (lastAutoKey && lrPlayDur > 0 && lrPlaySyncedAt > 0) {
            const estNow = lrPlaySec + (Date.now() - lrPlaySyncedAt) / 1000;
            if (estNow >= lrPlayDur - 6) {
              const [cSlug, cNum] = lastAutoKey.split('#');
              const nxtNum = String(parseInt(cNum, 10) + 1).padStart(2, '0');
              nextExpectedKey = `${cSlug}#${nxtNum}`;
            }
          }

          // Fast 2.2s tail with temporal time-consistent consensus + next-track turbo lock
          let hit = null;
          const sUltra = downsampleChunksTo8k(rolling, mic.ctx.sampleRate, 2.2);
          const rUltra = matchHashes(extractQueryHashes(sUltra), db, sUltra.length / SR);
          if (isConfidentHit(rUltra, 'fast', afPrevCand, nextExpectedKey)) {
            hit = rUltra[0];
          }
          if (!hit && rollingLen >= mic.ctx.sampleRate * 3.5) {
            const sMed = downsampleChunksTo8k(rolling, mic.ctx.sampleRate, 4.5);
            const rMed = matchHashes(extractQueryHashes(sMed), db, sMed.length / SR);
            if (isConfidentHit(rMed, 'deep', afPrevCand, nextExpectedKey)) {
              hit = rMed[0];
            } else if (rMed.length) {
              afPrevCand = { key: `${rMed[0].track.slug}#${rMed[0].track.num}`, posSec: rMed[0].posSec, ts: Date.now() };
            }
          } else if (!hit && rUltra.length) {
            afPrevCand = { key: `${rUltra[0].track.slug}#${rUltra[0].track.num}`, posSec: rUltra[0].posSec, ts: Date.now() };
          }
          // Deep 10.5s fallback only every 2nd tick to keep CPU light & snappy
          if (!hit && (afTickCount % 2 === 0) && rollingLen >= mic.ctx.sampleRate * 6.5) {
            const sFull = downsampleChunksTo8k(rolling, mic.ctx.sampleRate, 10.5);
            const rFull = matchHashes(extractQueryHashes(sFull), db, sFull.length / SR);
            if (isConfidentHit(rFull, 'deep', afPrevCand, nextExpectedKey)) {
              hit = rFull[0];
            }
          }
          if (hit) {
            const hitTrack = hit.track;
            const key = `${hitTrack.slug}#${hitTrack.num}`;
            afPrevCand = { key, posSec: hit.posSec, ts: Date.now() };
            statusEl.textContent = `🎵 ${hitTrack.cd_num} · 第 ${hitTrack.num} 首《${hitTrack.cn}》`;
            subEl.textContent = `V4 极速跟歌监听中 · 已同步至 ${fmtMMSS(hit.posSec)}`;
            if (key !== lastAutoKey) {
              lastAutoKey = key;
              await navigateSeamless(hitTrack.slug, hitTrack.num);
              syncLivingRoomTrack(hitTrack, hit.posSec);
            } else {
              // Same song still playing: keep lyrics & progress bar wirelessly locked to CD player!
              updateLrPlaybackPos(hit.posSec, false);
            }
          }
        }, 800);
      } catch (err) {
        stopAllAudio();
        alert((err && err.name === 'NotAllowedError')
          ? '请允许浏览器使用麦克风权限后再开启自动跟歌。'
          : ('无法启动自动跟歌：' + (err && err.message ? err.message : err)));
      }
    }

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-shazam-trigger]')) {
        startOnce();
      } else if (e.target.closest('[data-livingroom-trigger]')) {
        openLivingRoomStage();
      } else if (e.target.closest('[data-autofollow-trigger]')) {
        toggleAutoFollow(false);
      }
    });
    // Silently pre-warm V4 fingerprint DB in the background so first tap is instant
    setTimeout(() => { loadDB().catch(() => {}); }, 800);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectUI);
  } else {
    injectUI();
  }
})();
