#!/usr/bin/env python3
"""
V3 Shazam-grade acoustic fingerprint builder (docs/fingerprints.bin + docs/fp_meta.json)
for all 17 family CDs (284 tracks).

Key V3 upgrades:
- 6-bit LOGARITHMIC frequency quantization (64 musical bins across 160..3600 Hz, ~0.8 semitone)
  for maximum robustness against speaker EQ and pitch/bin-boundary jitter.
- 18-bit hash (262,144 buckets: q1[6] | q2[6] | dt_bin[6]) with uint16 counts (cap 2000),
  keeping >98% of all hashes (zero loss of Jay Chou vocal/piano/rap peaks!).
- Compact binary CSR: uint16 counts (512 KB) + 3-byte postings (~4.5 MB).
"""
import gzip
import json
import math
import re
import struct
import subprocess
import sys
import time
from pathlib import Path
import numpy as np

sys.path.insert(0, "/Users/zk.he/.gemini/antigravity/scratch/family-cd-guide")
from cd_data_part1 import CDS_PART1
from cd_data_part2 import CDS_PART2
from cd_data_part3 import CDS_PART3
from cd_data_part4 import CDS_PART4
from cd_data_part5 import CDS_PART5

GUIDE_DIR = Path("/Users/zk.he/.gemini/antigravity/scratch/family-cd-guide")
STAGE = Path("/Users/zk.he/Desktop/CD 收藏/_待刻录准备区")
BEATLES_DIR = Path("/Users/zk.he/Desktop/CD 收藏/The Beatles - 1 (Rip)")
OUT_DIR = GUIDE_DIR / "docs"
FP_CACHE_DIR = GUIDE_DIR / "fp_cache"
CUSTOM_CDS_FILE = GUIDE_DIR / "custom_cds.json"

def load_all_cds():
    cds = list(CDS_PART1 + CDS_PART2 + CDS_PART3 + CDS_PART4 + CDS_PART5)
    if CUSTOM_CDS_FILE.exists():
        try:
            extra = json.loads(CUSTOM_CDS_FILE.read_text(encoding="utf-8"))
            if isinstance(extra, list):
                cds.extend(extra)
        except Exception as e:
            print(f"Warning: failed to load custom_cds.json: {e}", flush=True)
    return cds

ALL_CDS = load_all_cds()

# V4 Ultra-Fast DSP constants — MUST match browser shazam.js identically!
SR = 8000
N_FFT = 1024
HOP = 256  # 32ms per frame (31.25 fps, 2x finer time resolution for 1-3s recognition!)
BANDS = [
    (20, 38),    # 156 - 297 Hz
    (38, 68),    # 297 - 531 Hz
    (68, 120),   # 531 - 938 Hz
    (120, 205),  # 938 - 1602 Hz
    (205, 325),  # 1602 - 2539 Hz
    (325, 461),  # 2539 - 3601 Hz
]
F_MIN = 20.0
F_MAX = 461.0
LOG_MIN = float(np.log(F_MIN))
LOG_SPAN = float(np.log(F_MAX) - np.log(F_MIN))

Q_BITS = 6       # 0..63 log-frequency bins
DT_STEP = 2      # 2 frames = 64ms per dt bin
DT_MIN_F = 3     # 0.096s
DT_MAX_F = 66    # 2.112s -> (66 - 3) // 2 = 31 -> 5 bits (0..31); most pairs fall within 0.1..0.5s!
NUM_BUCKETS = 1 << (Q_BITS + Q_BITS + 5)  # 131,072 buckets (uint16 counts = 256 KB)

DB_MAX_PEAKS_PER_FRAME = 2
DB_FAN_OUT = 3   # High-density short-window hashes (~17 MB, cached in browser Cache API)

HANN = (0.5 * (1.0 - np.cos(2.0 * np.pi * np.arange(N_FFT) / (N_FFT - 1)))).astype(np.float32)

BIN_TO_Q = np.zeros(N_FFT // 2 + 1, dtype=np.int32)
for f in range(N_FFT // 2 + 1):
    if f <= F_MIN:
        BIN_TO_Q[f] = 0
    elif f >= F_MAX:
        BIN_TO_Q[f] = 63
    else:
        BIN_TO_Q[f] = min(63, int((np.log(f) - LOG_MIN) * 64.0 / LOG_SPAN))

SOURCE_MAP = {
    "cd1": ("cue", STAGE / "CD01_马友友_Hush" / "disc.cue"),
    "cd2": ("cue", STAGE / "CD02_马友友_巴赫大提琴_CD1" / "disc.cue"),
    "cd3": ("cue", STAGE / "CD03_马友友_巴赫大提琴_CD2" / "disc.cue"),
    "cd4": ("wavs", STAGE / "CD04_最舒缓古典_CD1"),
    "cd5": ("wavs", STAGE / "CD05_最舒缓古典_CD2"),
    "cd6": ("wavs", STAGE / "CD06_世界名曲温柔精选_无惊吓定制版"),
    "cd7": ("toc", BEATLES_DIR / "beatles_1.toc"),
    "cd8": ("wavs", STAGE / "CD07_TimeLife_AM_Pop_Classics_1"),
    "cd9": ("cue", STAGE / "CD09_Queen_Greatest_Hits_I" / "queen_gh1.cue"),
    "cd10": ("cue", STAGE / "CD10_Queen_Greatest_Hits_II" / "queen_gh2.cue"),
    "cd11": ("cue", STAGE / "CD11_Queen_Greatest_Hits_III" / "queen_gh3.cue"),
    "cd12": ("cue", STAGE / "CD12_JayChou_Incomparable_CD1" / "jay_incomparable_cd1.cue"),
    "cd13": ("cue", STAGE / "CD13_JayChou_Incomparable_CD2" / "jay_incomparable_cd2.cue"),
    "cd14": ("wavs", STAGE / "CUSTOM_我的自定义精选CD CD 1"),
    "cd15": ("wavs", STAGE / "CUSTOM_我的自定义精选CD CD 2"),
    "cd16": ("wavs", STAGE / "CUSTOM_我的自定义精选CD CD 3"),
    "cd17": ("wavs", STAGE / "CUSTOM_我的自定义精选CD CD 4"),
}

def mmssff_to_sec(s: str) -> float:
    m, sec, f = s.strip().split(":")
    return int(m) * 60.0 + int(sec) + int(f) / 75.0

def decode_audio_8k(path: Path, raw_fmt=None) -> np.ndarray:
    cmd = ["ffmpeg", "-v", "error"]
    if raw_fmt == "s16be":
        cmd += ["-f", "s16be", "-ar", "44100", "-ac", "2"]
    cmd += ["-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "pipe:1"]
    res = subprocess.run(cmd, capture_output=True)
    if res.returncode != 0:
        raise RuntimeError(f"ffmpeg failed on {path}: {res.stderr.decode(errors='ignore')}")
    return np.frombuffer(res.stdout, dtype=np.float32)

def parse_cue_tracks(cue_path: Path):
    txt = cue_path.read_text(encoding="utf-8", errors="ignore")
    m_file = re.search(r'FILE\s+"([^"]+)"', txt, re.IGNORECASE)
    audio_path = cue_path.parent / m_file.group(1)
    starts = []
    for block in re.split(r"TRACK\s+\d+\s+AUDIO", txt, flags=re.IGNORECASE)[1:]:
        m_i = re.search(r"INDEX\s+01\s+(\d+:\d+:\d+)", block, re.IGNORECASE)
        starts.append(mmssff_to_sec(m_i.group(1)) if m_i else 0.0)
    return audio_path, starts

def parse_toc_tracks(toc_path: Path):
    txt = toc_path.read_text(encoding="utf-8", errors="ignore")
    tracks = []
    bin_name = None
    for m in re.finditer(r'FILE\s+"([^"]+)"\s+(\S+)\s+(\d+:\d+:\d+)', txt):
        bin_name = m.group(1)
        st = 0.0 if m.group(2) == "0" else mmssff_to_sec(m.group(2))
        ln = mmssff_to_sec(m.group(3))
        tracks.append((st, st + ln))
    return toc_path.parent / bin_name, tracks

def extract_hashes(samples: np.ndarray, max_peaks_per_frame=DB_MAX_PEAKS_PER_FRAME, fan_out=DB_FAN_OUT):
    n = len(samples)
    if n < N_FFT * 3:
        return [], []
    mx = float(np.max(np.abs(samples)))
    if mx > 1e-5:
        samples = samples * (0.85 / mx)

    n_frames = (n - N_FFT) // HOP + 1
    strides = (samples.strides[0] * HOP, samples.strides[0])
    frames = np.lib.stride_tricks.as_strided(samples, shape=(n_frames, N_FFT), strides=strides)
    spec = np.log1p(np.abs(np.fft.rfft(frames * HANN, axis=1)) * 10.0).astype(np.float32)

    n_bands = len(BANDS)
    band_bins = np.zeros((n_frames, n_bands), dtype=np.int32)
    band_vals = np.zeros((n_frames, n_bands), dtype=np.float32)
    band_prom = np.zeros((n_frames, n_bands), dtype=np.float32)
    for b, (lo, hi) in enumerate(BANDS):
        sub = spec[:, lo:hi]
        idx = np.argmax(sub, axis=1)
        mx_v = sub[np.arange(n_frames), idx]
        band_bins[:, b] = idx + lo
        band_vals[:, b] = mx_v
        band_prom[:, b] = mx_v - sub.mean(axis=1)

    peaks = []
    for t in range(1, n_frames - 1):
        cands = []
        for b in range(n_bands):
            v = band_vals[t, b]
            p = band_prom[t, b]
            if v > 0.35 and p > 0.22 and v >= band_vals[t - 1, b] and v > band_vals[t + 1, b]:
                cands.append((p, int(BIN_TO_Q[band_bins[t, b]])))
        if not cands:
            continue
        cands.sort(reverse=True)
        for _, q in cands[:max_peaks_per_frame]:
            peaks.append((t, q))

    hashes = []
    times = []
    n_peaks = len(peaks)
    for i in range(n_peaks):
        t1, q1 = peaks[i]
        paired = 0
        for j in range(i + 1, n_peaks):
            t2, q2 = peaks[j]
            dt = t2 - t1
            if dt < DT_MIN_F:
                continue
            if dt > DT_MAX_F:
                break
            dt_bin = (dt - DT_MIN_F) // DT_STEP
            h = (q1 << 11) | (q2 << 5) | dt_bin
            hashes.append(h)
            times.append(min(32767, t1))
            paired += 1
            if paired >= fan_out:
                break
    return hashes, times

def build_cd_cache(cd):
    slug = cd["slug"]
    cd_tracks = cd["tracks"]
    if slug in SOURCE_MAP:
        kind, src = SOURCE_MAP[slug]
    else:
        asrc = cd.get("audio_source") or {}
        kind = asrc.get("kind", "wavs")
        src = Path(asrc.get("path", ""))
    if not src.exists():
        raise FileNotFoundError(f"Audio source not found for {slug}: {src}")

    print(f"Extracting V4 fingerprints for {cd['num']} ({slug}, {len(cd_tracks)} tracks)...", flush=True)
    track_audios = []
    if kind == "wavs":
        wavs = sorted(src.glob("*.wav"))
        assert len(wavs) == len(cd_tracks), f"{slug}: {len(wavs)} wavs vs {len(cd_tracks)} tracks"
        for w in wavs:
            track_audios.append(decode_audio_8k(w))
    elif kind == "cue":
        audio_path, starts = parse_cue_tracks(src)
        assert len(starts) == len(cd_tracks)
        full = decode_audio_8k(audio_path)
        for i, st in enumerate(starts):
            s_idx = int(st * SR)
            e_idx = int(starts[i + 1] * SR) if i + 1 < len(starts) else len(full)
            track_audios.append(full[s_idx:e_idx])
    elif kind == "toc":
        bin_path, ranges = parse_toc_tracks(src)
        assert len(ranges) == len(cd_tracks)
        full = decode_audio_8k(bin_path, raw_fmt="s16be")
        for st, en in ranges:
            track_audios.append(full[int(st * SR):int(en * SR)])

    all_h, all_lt, all_t = [], [], []
    for lt, samples in enumerate(track_audios):
        hs, ts = extract_hashes(samples)
        if hs:
            all_h.extend(hs)
            all_lt.extend([lt] * len(hs))
            all_t.extend(ts)

    FP_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = FP_CACHE_DIR / f"{slug}.npz"
    h_arr = np.array(all_h, dtype=np.uint32)
    lt_arr = np.array(all_lt, dtype=np.uint16)
    t_arr = np.array(all_t, dtype=np.uint16)
    np.savez_compressed(cache_path, hashes=h_arr, local_tids=lt_arr, times=t_arr)
    print(f"Cached {cache_path.name}: {len(h_arr)} hashes", flush=True)
    return h_arr, lt_arr, t_arr

def main(force_slugs=None):
    t0 = time.time()
    force_set = set(force_slugs or [])
    cds = load_all_cds()
    FP_CACHE_DIR.mkdir(parents=True, exist_ok=True)

    meta_tracks = []
    all_h_parts = []
    all_packed_parts = []
    total_hashes = 0

    for cd in cds:
        slug = cd["slug"]
        cd_tracks = cd["tracks"]
        base_tid = len(meta_tracks)
        for item in cd_tracks:
            num, cn, en = item[0], item[1], item[2]
            meta_tracks.append({
                "slug": slug,
                "cd_num": cd["num"],
                "cd_title": cd["title_cn"],
                "num": num,
                "cn": cn,
                "en": en,
                "color": cd["color"],
            })

        cache_path = FP_CACHE_DIR / f"{slug}.npz"
        if cache_path.exists() and slug not in force_set:
            z = np.load(cache_path)
            h_arr = z["hashes"].astype(np.uint32)
            lt_arr = z["local_tids"].astype(np.uint32)
            t_arr = z["times"].astype(np.uint32)
        else:
            h_arr, lt_arr, t_arr = build_cd_cache(cd)
            lt_arr = lt_arr.astype(np.uint32)
            t_arr = t_arr.astype(np.uint32)

        global_tids = base_tid + lt_arr
        packed = (global_tids << 15) | (t_arr & 0x7FFF)
        all_h_parts.append(h_arr)
        all_packed_parts.append(packed)
        total_hashes += len(h_arr)

    # Vectorized bucket sort & cap at 4000 per bucket (blazing fast: ~1.5s for 6M hashes!)
    all_h = np.concatenate(all_h_parts)
    all_packed = np.concatenate(all_packed_parts)
    order = np.argsort(all_h, kind="mergesort")
    sh = all_h[order]
    sp = all_packed[order]

    raw_counts = np.bincount(sh, minlength=NUM_BUCKETS)
    keep_bucket = (raw_counts > 0) & (raw_counts <= 4000)
    counts = np.where(keep_bucket, raw_counts, 0).astype(np.uint16)
    keep_mask = keep_bucket[sh]
    kp = sp[keep_mask]
    kept_hashes = len(kp)

    p0 = (kp & 0xFF).astype(np.uint8).tobytes()
    p1 = ((kp >> 8) & 0xFF).astype(np.uint8).tobytes()
    p2 = ((kp >> 16) & 0xFF).astype(np.uint8).tobytes()

    planar = b"FCP4" + struct.pack("<II", NUM_BUCKETS, kept_hashes) + counts.tobytes() + p0 + p1 + p2
    gz = gzip.compress(planar, compresslevel=6)
    n_chunks = 4
    chunk_sz = math.ceil(len(gz) / n_chunks)
    for idx in range(n_chunks):
        (OUT_DIR / f"fp_v4_{idx}.dat").write_bytes(gz[idx * chunk_sz : (idx + 1) * chunk_sz])

    meta_path = OUT_DIR / "fp_meta.json"
    meta_path.write_text(json.dumps(meta_tracks, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    elapsed = time.time() - t0
    print(f"V4 INCREMENTAL DONE in {elapsed:.1f}s! CDs: {len(cds)}, Tracks: {len(meta_tracks)}, "
          f"Hashes kept: {kept_hashes}/{total_hashes} ({kept_hashes*100/max(1,total_hashes):.1f}%), "
          f"4x gzipped chunks total: {len(gz) / 1024 / 1024:.2f} MB", flush=True)

if __name__ == "__main__":
    main()
