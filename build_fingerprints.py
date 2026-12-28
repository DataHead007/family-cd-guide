#!/usr/bin/env python3
"""
Build a compact Shazam-style acoustic fingerprint database (docs/fingerprints.bin + docs/fp_meta.json)
for all 17 family CDs (284 tracks).
"""
import json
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

ALL_CDS = CDS_PART1 + CDS_PART2 + CDS_PART3 + CDS_PART4 + CDS_PART5
STAGE = Path("/Users/zk.he/Desktop/CD 收藏/_待刻录准备区")
BEATLES_DIR = Path("/Users/zk.he/Desktop/CD 收藏/The Beatles - 1 (Rip)")
OUT_DIR = Path("/Users/zk.he/.gemini/antigravity/scratch/family-cd-guide/docs")

# DSP constants — MUST match browser JS matcher identically!
SR = 8000
N_FFT = 1024
HOP = 512
BANDS = [(16, 35), (35, 69), (69, 137), (137, 257), (257, 449)]  # 125 Hz .. 3500 Hz
F_MIN = 16
F_SPAN = 433  # 449 - 16
Q_BITS = 6    # 0..63
DT_MIN = 3
DT_MAX = 34   # 32 values -> 5 bits (0..31)
NUM_BUCKETS = 1 << (Q_BITS + Q_BITS + 5)  # 131072
DB_MAX_PEAKS_PER_FRAME = 2
DB_FAN_OUT = 3

HANN = (0.5 * (1.0 - np.cos(2.0 * np.pi * np.arange(N_FFT) / (N_FFT - 1)))).astype(np.float32)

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
    if n < N_FFT:
        return [], []
    n_frames = (n - N_FFT) // HOP + 1
    # Vectorized framing
    strides = (samples.strides[0] * HOP, samples.strides[0])
    frames = np.lib.stride_tricks.as_strided(samples, shape=(n_frames, N_FFT), strides=strides)
    spec = np.log1p(np.abs(np.fft.rfft(frames * HANN, axis=1))).astype(np.float32)

    # For each band, find max bin and value per frame
    n_bands = len(BANDS)
    band_bins = np.zeros((n_frames, n_bands), dtype=np.int32)
    band_vals = np.zeros((n_frames, n_bands), dtype=np.float32)
    for b, (lo, hi) in enumerate(BANDS):
        sub = spec[:, lo:hi]
        idx = np.argmax(sub, axis=1)
        band_bins[:, b] = idx + lo
        band_vals[:, b] = sub[np.arange(n_frames), idx]

    frame_mean = band_vals.mean(axis=1)
    peaks = []  # list of (t, q_bin)
    for t in range(1, n_frames - 1):
        thresh = max(0.06, frame_mean[t] * 0.92)
        cands = []
        for b in range(n_bands):
            v = band_vals[t, b]
            if v >= thresh and v >= band_vals[t - 1, b] and v > band_vals[t + 1, b]:
                cands.append((v, band_bins[t, b]))
        if not cands:
            continue
        cands.sort(reverse=True)
        for _, fbin in cands[:max_peaks_per_frame]:
            q = min(63, int((fbin - F_MIN) * 64 / F_SPAN))
            peaks.append((t, q))

    # Pair anchors with targets in [DT_MIN, DT_MAX]
    hashes = []
    times = []
    n_peaks = len(peaks)
    for i in range(n_peaks):
        t1, q1 = peaks[i]
        paired = 0
        for j in range(i + 1, n_peaks):
            t2, q2 = peaks[j]
            dt = t2 - t1
            if dt < DT_MIN:
                continue
            if dt > DT_MAX:
                break
            h = (q1 << 11) | (q2 << 5) | (dt - DT_MIN)
            hashes.append(h)
            times.append(min(32767, t1))
            paired += 1
            if paired >= fan_out:
                break
    return hashes, times

def main():
    t0 = time.time()
    meta_tracks = []
    bucket_entries = [[] for _ in range(NUM_BUCKETS)]
    total_hashes = 0

    for cd in ALL_CDS:
        slug = cd["slug"]
        kind, src = SOURCE_MAP[slug]
        cd_tracks = cd["tracks"]
        print(f"Processing {cd['num']} ({slug}, {len(cd_tracks)} tracks)...", flush=True)

        track_audios = []
        if kind == "wavs":
            wavs = sorted(src.glob("*.wav"))
            assert len(wavs) == len(cd_tracks), f"{slug}: {len(wavs)} wavs vs {len(cd_tracks)} meta tracks"
            for w in wavs:
                track_audios.append(decode_audio_8k(w))
        elif kind == "cue":
            audio_path, starts = parse_cue_tracks(src)
            assert len(starts) == len(cd_tracks), f"{slug}: {len(starts)} cue tracks vs {len(cd_tracks)} meta tracks"
            full = decode_audio_8k(audio_path)
            for i, st in enumerate(starts):
                s_idx = int(st * SR)
                e_idx = int(starts[i + 1] * SR) if i + 1 < len(starts) else len(full)
                track_audios.append(full[s_idx:e_idx])
        elif kind == "toc":
            bin_path, ranges = parse_toc_tracks(src)
            assert len(ranges) == len(cd_tracks), f"{slug}: {len(ranges)} toc tracks vs {len(cd_tracks)} meta tracks"
            full = decode_audio_8k(bin_path, raw_fmt="s16be")
            for st, en in ranges:
                track_audios.append(full[int(st * SR):int(en * SR)])

        for idx, (item, samples) in enumerate(zip(cd_tracks, track_audios)):
            track_id = len(meta_tracks)
            num, cn, en, dur = item[0], item[1], item[2], item[3]
            meta_tracks.append({
                "slug": slug,
                "cd_num": cd["num"],
                "cd_title": cd["title_cn"],
                "num": num,
                "cn": cn,
                "en": en,
                "color": cd["color"],
            })
            hs, ts = extract_hashes(samples)
            for h, t1 in zip(hs, ts):
                # Pack 24-bit entry: track_id (9 bits: 0..511) << 15 | t1 (15 bits: 0..32767)
                packed = (track_id << 15) | (t1 & 0x7FFF)
                bucket_entries[h].append(packed)
            total_hashes += len(hs)

    # Cap overly noisy buckets (optional anti-collision) & serialize binary CSR
    counts = np.zeros(NUM_BUCKETS, dtype=np.uint16)
    postings_bytes = bytearray()
    kept_hashes = 0
    for h in range(NUM_BUCKETS):
        entries = bucket_entries[h]
        if len(entries) > 600:
            # Extremely common noise hash -> skip
            continue
        counts[h] = len(entries)
        kept_hashes += len(entries)
        for packed in entries:
            postings_bytes.append(packed & 0xFF)
            postings_bytes.append((packed >> 8) & 0xFF)
            postings_bytes.append((packed >> 16) & 0xFF)

    bin_path = OUT_DIR / "fingerprints.bin"
    with bin_path.open("wb") as f:
        f.write(b"FCD1")  # Magic
        f.write(struct.pack("<II", NUM_BUCKETS, kept_hashes))
        f.write(counts.tobytes())
        f.write(postings_bytes)

    meta_path = OUT_DIR / "fp_meta.json"
    meta_path.write_text(json.dumps(meta_tracks, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    elapsed = time.time() - t0
    print(f"DONE in {elapsed:.1f}s! Tracks: {len(meta_tracks)}, Hashes: {kept_hashes}/{total_hashes}, "
          f"fingerprints.bin: {bin_path.stat().st_size / 1024 / 1024:.2f} MB, "
          f"fp_meta.json: {meta_path.stat().st_size / 1024:.1f} KB")

if __name__ == "__main__":
    main()
