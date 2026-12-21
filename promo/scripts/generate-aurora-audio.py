import asyncio
import math
import struct
import subprocess
import wave
from pathlib import Path
import edge_tts

ROOT = Path(r"C:\Users\NAYAN VERMA\.gemini\antigravity\scratch\flow\promo")
OUT_DIR = ROOT / "public" / "audio" / "aurora-v4"
TMP_DIR = OUT_DIR / "_tmp"
OUT_DIR.mkdir(parents=True, exist_ok=True)
TMP_DIR.mkdir(parents=True, exist_ok=True)

FFMPEG = str(
    ROOT
    / "node_modules"
    / ".pnpm"
    / "@remotion+compositor-win32-x64-msvc@4.0.550"
    / "node_modules"
    / "@remotion"
    / "compositor-win32-x64-msvc"
    / "ffmpeg.exe"
)

SR = 48000
DUR_S = 60.0
TOTAL_SAMPLES = int(SR * DUR_S)

# Energetic, smiling, charming voice chosen from vaani-cinetic-launch-16x9.mp4
VOICE = "en-US-AriaNeural"

# (id, start_s, text, rate, pitch) — snappy, upbeat, zero slow dragging!
VO_LINES = [
    ("a01", 0.45, "Typing? Come on — still typing in 2026?", "+18%", "+5Hz"),
    ("a02", 5.15, "We just made it effortless!", "+15%", "+6Hz"),
    ("a03", 9.05, "Meet Vaani! Your voice, typed anywhere!", "+16%", "+6Hz"),
    ("a04", 14.15, "Watch this — let me show you!", "+20%", "+5Hz"),
    ("a05", 17.20, "Hold Alt. Speak naturally. Done! WhatsApp, Gmail, VS Code — wherever your cursor is, Vaani types!", "+18%", "+5Hz"),
    ("a06", 27.15, "Speak Japanese, type English! Speak French, type Hindi! Twenty languages, one voice!", "+17%", "+5Hz"),
    ("a07", 37.15, "Casual with friends, formal with your boss — Vaani nails the tone every time!", "+16%", "+5Hz"),
    ("a08", 43.15, "Your words. Your voice. Your look!", "+14%", "+5Hz"),
    ("a09", 49.25, "Stop typing. Start speaking!", "+8%", "+3Hz"),
    ("a10", 54.35, "Vaani. Just speak — it types itself!", "+6%", "+4Hz"),
]


def read_wav_stereo(path: Path) -> list[float]:
    with wave.open(str(path), "rb") as w:
        raw = w.readframes(w.getnframes())
    ints = struct.unpack(f"<{len(raw)//2}h", raw)
    return [x / 32768.0 for x in ints]


def write_wav_stereo(path: Path, samples: list[float]) -> None:
    clamped = [max(-32767, min(32767, int(round(x * 32767.0)))) for x in samples]
    raw = struct.pack(f"<{len(clamped)}h", *clamped)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(raw)


def decode_to_wav(src: Path, dst: Path, start_s: float = 0.0) -> None:
    cmd = [FFMPEG, "-y"]
    if start_s > 0:
        cmd += ["-ss", f"{start_s:.3f}"]
    cmd += ["-i", str(src), "-ar", str(SR), "-ac", "2", "-acodec", "pcm_s16le", str(dst), "-loglevel", "error"]
    subprocess.run(cmd, check=True)


def trim_norm(samples: list[float], peak_target: float = 0.85) -> list[float]:
    n = len(samples) // 2
    thr = 0.008
    first = 0
    for i in range(n):
        if abs(samples[2 * i]) > thr or abs(samples[2 * i + 1]) > thr:
            first = max(0, i - int(0.025 * SR))
            break
    last = n - 1
    for i in range(n - 1, -1, -1):
        if abs(samples[2 * i]) > thr or abs(samples[2 * i + 1]) > thr:
            last = min(n - 1, i + int(0.055 * SR))
            break
    seg = samples[2 * first : 2 * (last + 1)]
    peak = max((abs(x) for x in seg), default=1.0)
    g = peak_target / max(peak, 1e-6)
    out = [x * g for x in seg]
    fade = min(int(0.012 * SR), len(out) // 4)
    for i in range(fade):
        f = i / max(1, fade)
        out[2 * i] *= f
        out[2 * i + 1] *= f
        j = len(out) // 2 - 1 - i
        out[2 * j] *= f
        out[2 * j + 1] *= f
    return out


def mix_at(mix: list[float], buf: list[float], time_s: float, gain: float = 1.0) -> None:
    off = int(round(time_s * SR))
    n = len(buf) // 2
    for i in range(n):
        idx = off + i
        if 0 <= idx < TOTAL_SAMPLES:
            mix[2 * idx] += buf[2 * i] * gain
            mix[2 * idx + 1] += buf[2 * i + 1] * gain


def add_shimmer(mix: list[float], time_s: float, dur_s: float = 0.65, gain: float = 0.14) -> None:
    off = int(round(time_s * SR))
    n = int(round(dur_s * SR))
    for i in range(n):
        idx = off + i
        if 0 <= idx < TOTAL_SAMPLES:
            t = i / SR
            env = math.exp(-t * 4.8) * min(1.0, t / 0.03)
            s = (
                math.sin(2 * math.pi * 523.25 * t) * 0.45
                + math.sin(2 * math.pi * 659.25 * t) * 0.32
                + math.sin(2 * math.pi * 1046.5 * t) * 0.23
            ) * env * gain
            mix[2 * idx] += s
            mix[2 * idx + 1] += s


def add_riser(mix: list[float], start_s: float, dur_s: float = 2.0, gain: float = 0.14) -> None:
    off = int(round(start_s * SR))
    n = int(round(dur_s * SR))
    phase = 0.0
    for i in range(n):
        idx = off + i
        if 0 <= idx < TOTAL_SAMPLES:
            p = i / max(1, n)
            freq = 120.0 + p * p * 820.0
            phase += 2 * math.pi * freq / SR
            env = (p ** 2.2) * (1.0 if p < 0.94 else (1.0 - p) / 0.06)
            s = math.sin(phase) * env * gain
            mix[2 * idx] += s
            mix[2 * idx + 1] += s


async def synth_all() -> None:
    for vid, _, text, rate, pitch in VO_LINES:
        c = edge_tts.Communicate(text=text, voice=VOICE, rate=rate, pitch=pitch)
        await c.save(str(TMP_DIR / f"{vid}.mp3"))


def main() -> None:
    asyncio.run(synth_all())

    # Decode music bed ("Better Times are Coming" — upbeat fusion vibe)
    bed_wav = TMP_DIR / "bed.wav"
    decode_to_wav(ROOT / "public" / "music" / "bed.mp3", bed_wav, start_s=2.13)
    bed = read_wav_stereo(bed_wav)
    bed_n = len(bed) // 2

    mix = [0.0] * (TOTAL_SAMPLES * 2)
    vo_env = [0.0] * TOTAL_SAMPLES

    # Place all 10 VO lines
    for vid, t0, _, _, _ in VO_LINES:
        wav = TMP_DIR / f"{vid}.wav"
        decode_to_wav(TMP_DIR / f"{vid}.mp3", wav)
        buf = trim_norm(read_wav_stereo(wav), 0.85)
        mix_at(mix, buf, t0, 0.96)
        off = int(round(t0 * SR))
        for i in range(len(buf) // 2):
            idx = off + i
            if 0 <= idx < TOTAL_SAMPLES:
                vo_env[idx] = max(vo_env[idx], abs(buf[2 * i]), abs(buf[2 * i + 1]))

    # Dynamic music bed:
    # 0–5s muffled low-pass -> 5–9s opening -> 9s BEAT DROP full energy ->
    # 49s peak -> 53.5–54.0s half-beat silence -> 54–60s warm fade
    duck = 0.0
    atk = 1.0 - math.exp(-1.0 / (0.04 * SR))
    rel = 1.0 - math.exp(-1.0 / (0.28 * SR))
    lp_l = 0.0
    lp_r = 0.0

    for i in range(TOTAL_SAMPLES):
        t = i / SR
        tgt = 1.0 if vo_env[i] > 0.04 else 0.0
        duck += (tgt - duck) * (atk if tgt > duck else rel)

        # ~12 dB duck under voice (0.25 ratio)
        duck_g = 1.0 - duck * 0.72
        if t < 5.0:
            sec_g = 0.24
            cutoff = 0.04  # heavily muffled low-pass
        elif t < 9.0:
            p = (t - 5.0) / 4.0
            sec_g = 0.26 + p * 0.08
            cutoff = 0.06 + p * 0.44
        elif 53.45 <= t < 54.05:
            sec_g = 0.0  # crisp half-beat silence before closing line!
            cutoff = 1.0
        elif t >= 54.05:
            sec_g = 0.22 * max(0.0, (60.0 - t) / 6.0) ** 0.7
            cutoff = 0.45
        else:
            sec_g = 0.36
            cutoff = 1.0

        bi = i % bed_n
        raw_l = bed[2 * bi]
        raw_r = bed[2 * bi + 1]
        lp_l += (raw_l - lp_l) * cutoff
        lp_r += (raw_r - lp_r) * cutoff
        g = sec_g * duck_g
        mix[2 * i] += lp_l * g
        mix[2 * i + 1] += lp_r * g

    # Studio SFX hits
    def load_sfx(rel_path: str, tag: str) -> list[float]:
        dst = TMP_DIR / f"{tag}.wav"
        decode_to_wav(ROOT / "public" / rel_path, dst)
        return trim_norm(read_wav_stereo(dst), 0.72)

    whoosh = load_sfx("sfx/kenney-rpg-cloth1.ogg", "whoosh")
    pop = load_sfx("sfx/mixkit-3124.wav", "pop")
    key_click = load_sfx("sfx/mixkit-1125.wav", "key")
    impact = load_sfx("sfx/mixkit-2070.wav", "impact")

    for ts in (4.9, 8.9, 13.9, 16.9, 26.9, 36.9, 42.9, 48.9):
        mix_at(mix, whoosh, ts, 0.26)
    mix_at(mix, impact, 9.0, 0.38)       # beat drop
    add_shimmer(mix, 9.05, 0.75, 0.16)   # orb bloom shimmer
    mix_at(mix, key_click, 18.2, 0.38)   # Alt press key click
    mix_at(mix, pop, 18.4, 0.28)         # cursor click pop
    mix_at(mix, pop, 29.0, 0.18)
    mix_at(mix, pop, 31.6, 0.18)
    mix_at(mix, pop, 34.0, 0.18)
    add_riser(mix, 46.8, 2.2, 0.16)      # riser into counter beat!
    mix_at(mix, impact, 49.0, 0.34)
    add_shimmer(mix, 54.1, 0.85, 0.14)   # orb -> logo shimmer

    peak = max((abs(x) for x in mix), default=1.0)
    norm = min(1.0, 0.90 / max(peak, 1e-6))
    mix = [x * norm for x in mix]
    write_wav_stereo(OUT_DIR / "aurora-mix.wav", mix)
    print(f"OK aurora-mix.wav 60.0s peak={peak:.3f} norm={norm:.3f}")


if __name__ == "__main__":
    main()
