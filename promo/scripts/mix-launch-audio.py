"""
Mixes one spotless 48kHz stereo PCM master track (`master-mix.wav`):
- Real licensed studio music (`public/music/bed.mp3`, 120 BPM)
- Smooth RMS envelope sidechain ducking whenever Aria speaks (zero clipping, zero FM static!)
- Exact frame-locked expressive Aria voiceover WAVs (`vo-manifest.json`)
- Real dry licensed studio SFX (`mixkit-3124`, `mixkit-2997`, `mixkit-2070`, `mixkit-1125`)
"""
import array
import json
import math
import subprocess
import wave
from pathlib import Path

SR = 48_000
PROMO = Path(__file__).resolve().parent.parent
MANIFEST = json.loads((PROMO / "src" / "cinetic" / "vo-manifest.json").read_text(encoding="utf-8"))
OUT_DIR = PROMO / "public" / "audio" / "launch-v2"
OUT_WAV = OUT_DIR / "master-mix.wav"


def find_ffmpeg() -> str:
    matches = list((PROMO / "node_modules" / ".pnpm").rglob("ffmpeg.exe"))
    return str(matches[0]) if matches else "ffmpeg"


def load_stereo_48k(path: Path, ffmpeg: str) -> tuple[array.array, array.array]:
    tmp = OUT_DIR / f".tmp-{path.stem}.wav"
    subprocess.check_call(
        [ffmpeg, "-v", "error", "-y", "-i", str(path), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(tmp)]
    )
    with wave.open(str(tmp), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    tmp.unlink(missing_ok=True)
    inter = array.array("h")
    inter.frombytes(raw)
    n = len(inter) // 2
    left = array.array("f", (inter[i * 2] / 32768.0 for i in range(n)))
    right = array.array("f", (inter[i * 2 + 1] / 32768.0 for i in range(n)))
    return left, right


def add_clip(dst_l, dst_r, src_l, src_r, start_sample: int, gain: float = 1.0) -> None:
    total = len(dst_l)
    n = min(len(src_l), total - start_sample)
    if n <= 0 or start_sample < 0:
        return
    for i in range(n):
        dst_l[start_sample + i] += src_l[i] * gain
        dst_r[start_sample + i] += src_r[i] * gain


def main() -> None:
    ffmpeg = find_ffmpeg()
    fps = MANIFEST["fps"]
    total_frames = MANIFEST["totalFrames"]
    total_samples = int(round((total_frames / fps) * SR))

    vo_l = array.array("f", [0.0]) * total_samples
    vo_r = array.array("f", [0.0]) * total_samples
    sfx_l = array.array("f", [0.0]) * total_samples
    sfx_r = array.array("f", [0.0]) * total_samples

    # 1. Place crisp voiceover clips
    for scene in MANIFEST["scenes"]:
        clip_path = PROMO / "public" / scene["file"]
        cl, cr = load_stereo_48k(clip_path, ffmpeg)
        start_s = int(round(((scene["startFrame"] + 3) / fps) * SR))
        add_clip(vo_l, vo_r, cl, cr, start_s, gain=0.92)

    # 2. Place tasteful dry studio SFX from cinetic kit (quiet & tactile!)
    click_l, click_r = load_stereo_48k(PROMO / "public" / "sfx" / "mixkit-2997.wav", ffmpeg)
    soft_l, soft_r = load_stereo_48k(PROMO / "public" / "sfx" / "mixkit-3124.wav", ffmpeg)
    impact_l, impact_r = load_stereo_48k(PROMO / "public" / "sfx" / "mixkit-2070.wav", ffmpeg)
    key_l, key_r = load_stereo_48k(PROMO / "public" / "sfx" / "mixkit-1125.wav", ffmpeg)

    # Only take first 0.25s of mouse clicks so they stay crisp & single-shot
    click_l, click_r = click_l[: int(SR * 0.22)], click_r[: int(SR * 0.22)]
    soft_l, soft_r = soft_l[: int(SR * 0.45)], soft_r[: int(SR * 0.45)]
    impact_l, impact_r = impact_l[: int(SR * 0.8)], impact_r[: int(SR * 0.8)]
    key_l, key_r = key_l[: int(SR * 0.16)], key_r[: int(SR * 0.16)]

    by_id = {s["id"]: s for s in MANIFEST["scenes"]}
    def place_sfx(sl, sr_a, frame: int, gain: float):
        add_clip(sfx_l, sfx_r, sl, sr_a, int(round((frame / fps) * SR)), gain)

    # Reveal soft impact when the 3D iridescent orb blooms
    place_sfx(impact_l, impact_r, by_id["c2-reveal"]["startFrame"] + 2, 0.26)
    # Tactile key press + release on Right Alt dictation
    d_start = by_id["c3-dictation"]["startFrame"]
    place_sfx(key_l, key_r, d_start + 22, 0.28)
    place_sfx(soft_l, soft_r, d_start + int(by_id["c3-dictation"]["durationFrames"] * 0.56), 0.24)
    # Crisp cursor click taps on Languages cascade
    l_start = by_id["c4-languages"]["startFrame"]
    l_dur = by_id["c4-languages"]["durationFrames"]
    place_sfx(click_l, click_r, l_start + 22, 0.20)
    place_sfx(click_l, click_r, l_start + int(l_dur * 0.46), 0.20)
    place_sfx(click_l, click_r, l_start + int(l_dur * 0.72), 0.20)
    # Alt+Q tap igniting Clarity card
    cl_s = by_id["c5-clarity"]["startFrame"]
    cl_d = by_id["c5-clarity"]["durationFrames"]
    place_sfx(soft_l, soft_r, cl_s + int(cl_d * 0.34), 0.26)
    # Light impact landing the indigo constellation payoff (ending scene stays music-only!)
    place_sfx(impact_l, impact_r, by_id["c8-constellation"]["startFrame"] + 2, 0.22)

    # 3. Real licensed studio music (`bed.mp3`, 120 BPM) starting on its upbeat drop (2.13s)
    bed_l, bed_r = load_stereo_48k(PROMO / "public" / "music" / "bed.mp3", ffmpeg)
    bed_offset = int(2.13 * SR)
    bed_l = bed_l[bed_offset:]
    bed_r = bed_r[bed_offset:]

    # Build smooth sidechain ducking envelope from voiceover activity (10ms RMS hops)
    hop = int(SR * 0.01)
    n_hops = (total_samples + hop - 1) // hop
    env_gain = 1.0
    duck_arr = [0.32] * n_hops
    for h in range(n_hops):
        s0 = h * hop
        s1 = min(total_samples, s0 + hop)
        acc = 0.0
        for i in range(s0, s1, 4):
            acc += vo_l[i] * vo_l[i]
        rms = math.sqrt(acc / max(1, (s1 - s0) / 4))
        target = 0.17 if rms > 0.025 else 0.44
        # Fast attack duck (~30ms), smooth musical release (~350ms)
        coeff = 0.35 if target < env_gain else 0.04
        env_gain += (target - env_gain) * coeff
        duck_arr[h] = env_gain

    # Sum cleanly with generous headroom & smooth intro/outro fade (ZERO harsh tanh clipping!)
    mix_l = array.array("f", [0.0]) * total_samples
    mix_r = array.array("f", [0.0]) * total_samples
    fade_in_n = int(SR * 0.4)
    fade_out_n = int(SR * 2.1)
    bed_len = len(bed_l)

    peak = 1e-6
    for i in range(total_samples):
        bi = i % bed_len
        dg = duck_arr[min(n_hops - 1, i // hop)]
        fade = 1.0
        if i < fade_in_n:
            fade = i / fade_in_n
        elif i > total_samples - fade_out_n:
            fade = max(0.0, (total_samples - i) / fade_out_n)
        ml = vo_l[i] + sfx_l[i] + bed_l[bi] * dg * fade
        mr = vo_r[i] + sfx_r[i] + bed_r[bi] * dg * fade
        mix_l[i] = ml
        mix_r[i] = mr
        p = max(abs(ml), abs(mr))
        if p > peak:
            peak = p

    # Clean linear peak normalization to -1.2 dBFS (zero distortion!)
    norm = min(1.0, 0.87 / peak)
    out = array.array("h", [0]) * (total_samples * 2)
    for i in range(total_samples):
        out[i * 2] = int(max(-32767, min(32767, round(mix_l[i] * norm * 32767.0))))
        out[i * 2 + 1] = int(max(-32767, min(32767, round(mix_r[i] * norm * 32767.0))))

    with wave.open(str(OUT_WAV), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(out.tobytes())

    print(f"Wrote spotless master audio: {OUT_WAV} ({total_samples/SR:.2f}s, peak={peak:.3f}, norm={norm:.3f})")


if __name__ == "__main__":
    main()
