import asyncio
import math
import struct
import subprocess
import wave
from pathlib import Path
import edge_tts

ROOT = Path(r"C:\Users\NAYAN VERMA\.gemini\antigravity\scratch\flow\promo")
OUT_DIR = ROOT / "public" / "audio" / "just-speak"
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

VOICE = "en-IN-PrabhatNeural"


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


def trim_norm(samples: list[float], peak_target: float = 0.78) -> list[float]:
    n = len(samples) // 2
    thr = 0.008
    first = 0
    for i in range(n):
        if abs(samples[2 * i]) > thr or abs(samples[2 * i + 1]) > thr:
            first = max(0, i - int(0.03 * SR))
            break
    last = n - 1
    for i in range(n - 1, -1, -1):
        if abs(samples[2 * i]) > thr or abs(samples[2 * i + 1]) > thr:
            last = min(n - 1, i + int(0.06 * SR))
            break
    seg = samples[2 * first : 2 * (last + 1)]
    peak = max((abs(x) for x in seg), default=1.0)
    g = peak_target / max(peak, 1e-6)
    out = [x * g for x in seg]
    fade = min(int(0.015 * SR), len(out) // 4)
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


def add_alt_low_tone(mix: list[float], time_s: float, dur_s: float = 0.42, gain: float = 0.24) -> None:
    """Warm soft low harmonic tone on Alt press (smooth cosine envelope, zero clicks)."""
    off = int(round(time_s * SR))
    n = int(round(dur_s * SR))
    for i in range(n):
        idx = off + i
        if 0 <= idx < TOTAL_SAMPLES:
            t = i / SR
            env = math.sin(math.pi * min(1.0, i / max(1, int(0.04 * SR))) * 0.5) if i < 0.04 * SR else math.exp(-t * 6.5)
            # Gentle warm fundamental 98 Hz (G2) + subtle 196 Hz octave
            s = (math.sin(2 * math.pi * 98.0 * t) * 0.78 + math.sin(2 * math.pi * 196.0 * t) * 0.22) * env * gain
            mix[2 * idx] += s
            mix[2 * idx + 1] += s


async def synth_vo() -> None:
    c1 = edge_tts.Communicate(
        text="Client ko bol do ki proposal Friday tak bhej denge.",
        voice=VOICE,
        rate="-4%",
        pitch="-2Hz",
    )
    await c1.save(str(TMP_DIR / "demo-hi.mp3"))

    c2 = edge_tts.Communicate(
        text="Hold the key. Say it your way.",
        voice=VOICE,
        rate="-8%",
        pitch="-5Hz",
    )
    await c2.save(str(TMP_DIR / "close-calm.mp3"))


def main() -> None:
    asyncio.run(synth_vo())

    # Decode quiet pulse-style bed (bed2.mp3 = "South Waves")
    bed_wav = TMP_DIR / "bed2.wav"
    decode_to_wav(ROOT / "public" / "music" / "bed2.mp3", bed_wav, start_s=2.61)
    bed = read_wav_stereo(bed_wav)
    bed_n = len(bed) // 2

    mix = [0.0] * (TOTAL_SAMPLES * 2)

    # Decode calm voice lines
    d1_wav = TMP_DIR / "demo-hi.wav"
    decode_to_wav(TMP_DIR / "demo-hi.mp3", d1_wav)
    vo_demo = trim_norm(read_wav_stereo(d1_wav), 0.78)

    d2_wav = TMP_DIR / "close-calm.wav"
    decode_to_wav(TMP_DIR / "close-calm.mp3", d2_wav)
    vo_close = trim_norm(read_wav_stereo(d2_wav), 0.74)

    # Build voice envelope for gentle ducking
    vo_env = [0.0] * TOTAL_SAMPLES
    for buf, t0 in [(vo_demo, 6.4), (vo_close, 55.4)]:
        off = int(t0 * SR)
        for i in range(len(buf) // 2):
            idx = off + i
            if 0 <= idx < TOTAL_SAMPLES:
                vo_env[idx] = max(vo_env[idx], abs(buf[2 * i]), abs(buf[2 * i + 1]))

    # Quiet pulse-style bed + gentle slow fade in/out
    duck = 0.0
    atk = 1.0 - math.exp(-1.0 / (0.06 * SR))
    rel = 1.0 - math.exp(-1.0 / (0.45 * SR))
    for i in range(TOTAL_SAMPLES):
        t = i / SR
        tgt = 1.0 if vo_env[i] > 0.04 else 0.0
        duck += (tgt - duck) * (atk if tgt > duck else rel)
        base_g = 0.16 * (1.0 - duck * 0.55)
        # Soft fade in 0..1.5s, gentle fade out 57..60s
        if t < 1.5:
            base_g *= t / 1.5
        if t > 57.0:
            base_g *= max(0.0, (60.0 - t) / 3.0)
        bi = i % bed_n
        mix[2 * i] += bed[2 * bi] * base_g
        mix[2 * i + 1] += bed[2 * bi + 1] * base_g

    # Real key clicks ONLY in the opening (0:00–0:03.6)
    key_wav = TMP_DIR / "key.wav"
    decode_to_wav(ROOT / "public" / "sfx" / "mixkit-1125.wav", key_wav)
    key_click = trim_norm(read_wav_stereo(key_wav), 0.52)
    for t_click in (0.45, 0.72, 1.05, 1.28, 1.62, 1.88, 2.25, 2.52, 2.86):
        mix_at(mix, key_click, t_click, 0.28)

    # One low warm tone on every Alt press
    for t_alt in (4.15, 5.95, 16.5, 20.6, 24.4, 36.6, 40.8, 54.4):
        add_alt_low_tone(mix, t_alt, dur_s=0.46, gain=0.22)

    # Place calm voices
    mix_at(mix, vo_demo, 6.4, 0.92)
    mix_at(mix, vo_close, 55.4, 0.88)

    # Gentle linear peak norm (-1.0 dBFS, zero clipping)
    peak = max((abs(x) for x in mix), default=1.0)
    norm = min(1.0, 0.89 / max(peak, 1e-6))
    mix = [x * norm for x in mix]

    out = OUT_DIR / "master.wav"
    write_wav_stereo(out, mix)
    print(f"OK master.wav {DUR_S:.2f}s peak={peak:.3f} norm={norm:.3f}")


if __name__ == "__main__":
    main()
