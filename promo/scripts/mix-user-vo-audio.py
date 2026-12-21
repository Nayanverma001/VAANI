import math
import struct
import subprocess
import wave
from pathlib import Path

ROOT = Path(r"C:\Users\NAYAN VERMA\.gemini\antigravity\scratch\flow\promo")
USER_VO = Path(
    r"C:\Users\NAYAN VERMA\.gemini\antigravity\brain\a7acf993-0080-409b-b88e-52cf661cbc2c\.user_uploaded\uploaded_media_1797865488091.wav"
)
OUT_DIR = ROOT / "public" / "audio" / "user-launch"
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
VO_OFFSET_S = 0.50          # Clean cinematic intro breath before "Typing?"
DUR_S = 49.50               # 45.51s real VO + 0.50s lead + 3.49s cinematic end card
TOTAL_SAMPLES = int(SR * DUR_S)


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
    cmd += [
        "-i", str(src),
        "-ar", str(SR),
        "-ac", "2",
        "-acodec", "pcm_s16le",
        str(dst),
        "-loglevel", "error",
    ]
    subprocess.run(cmd, check=True)


def norm_vo(samples: list[float], peak_target: float = 0.88) -> list[float]:
    # Gentle soft-knee warmth & linear peak normalize (zero distortion)
    peak = max((abs(x) for x in samples), default=1.0)
    g = peak_target / max(peak, 1e-6)
    out = [x * g for x in samples]
    fade = min(int(0.015 * SR), len(out) // 4)
    for i in range(fade):
        f = i / max(1, fade)
        out[2 * i] *= f
        out[2 * i + 1] *= f
        j = len(out) // 2 - 1 - i
        out[2 * j] *= f
        out[2 * j + 1] *= f
    return out


def trim_norm(samples: list[float], peak_target: float = 0.72) -> list[float]:
    n = len(samples) // 2
    thr = 0.008
    first = 0
    for i in range(n):
        if abs(samples[2 * i]) > thr or abs(samples[2 * i + 1]) > thr:
            first = max(0, i - int(0.02 * SR))
            break
    last = n - 1
    for i in range(n - 1, -1, -1):
        if abs(samples[2 * i]) > thr or abs(samples[2 * i + 1]) > thr:
            last = min(n - 1, i + int(0.05 * SR))
            break
    seg = samples[2 * first : 2 * (last + 1)]
    peak = max((abs(x) for x in seg), default=1.0)
    g = peak_target / max(peak, 1e-6)
    return [x * g for x in seg]


def mix_at(mix: list[float], buf: list[float], time_s: float, gain: float = 1.0) -> None:
    off = int(round(time_s * SR))
    n = len(buf) // 2
    for i in range(n):
        idx = off + i
        if 0 <= idx < TOTAL_SAMPLES:
            mix[2 * idx] += buf[2 * i] * gain
            mix[2 * idx + 1] += buf[2 * i + 1] * gain


def add_shimmer(mix: list[float], time_s: float, dur_s: float = 0.72, gain: float = 0.13) -> None:
    off = int(round(time_s * SR))
    n = int(round(dur_s * SR))
    for i in range(n):
        idx = off + i
        if 0 <= idx < TOTAL_SAMPLES:
            t = i / SR
            env = math.exp(-t * 4.5) * min(1.0, t / 0.025)
            s = (
                math.sin(2 * math.pi * 523.25 * t) * 0.45
                + math.sin(2 * math.pi * 659.25 * t) * 0.32
                + math.sin(2 * math.pi * 1046.5 * t) * 0.23
            ) * env * gain
            mix[2 * idx] += s
            mix[2 * idx + 1] += s


def add_riser(mix: list[float], start_s: float, dur_s: float = 1.8, gain: float = 0.12) -> None:
    off = int(round(start_s * SR))
    n = int(round(dur_s * SR))
    phase = 0.0
    for i in range(n):
        idx = off + i
        if 0 <= idx < TOTAL_SAMPLES:
            p = i / max(1, n)
            freq = 110.0 + p * p * 780.0
            phase += 2 * math.pi * freq / SR
            env = (p ** 2.2) * (1.0 if p < 0.94 else (1.0 - p) / 0.06)
            s = math.sin(phase) * env * gain
            mix[2 * idx] += s
            mix[2 * idx + 1] += s


def main() -> None:
    # 1. Read user's real voiceover (already 48kHz stereo PCM WAV)
    vo_buf = norm_vo(read_wav_stereo(USER_VO), peak_target=0.90)

    # 2. Decode music bed ("Better Times are Coming" — 120 BPM upbeat groove)
    bed_wav = TMP_DIR / "bed.wav"
    decode_to_wav(ROOT / "public" / "music" / "bed.mp3", bed_wav, start_s=2.13)
    bed = read_wav_stereo(bed_wav)
    bed_n = len(bed) // 2

    mix = [0.0] * (TOTAL_SAMPLES * 2)
    vo_env = [0.0] * TOTAL_SAMPLES

    # Place real VO at +0.50s
    mix_at(mix, vo_buf, VO_OFFSET_S, gain=0.98)
    vo_off = int(round(VO_OFFSET_S * SR))
    for i in range(len(vo_buf) // 2):
        idx = vo_off + i
        if 0 <= idx < TOTAL_SAMPLES:
            a = max(abs(vo_buf[2 * i]), abs(vo_buf[2 * i + 1]))
            if a > vo_env[idx]:
                vo_env[idx] = a

    # 3. Dynamic sidechain-ducked soundtrack synced to the user's exact vocal beats:
    #    0.00 - 3.60s : Muffled low-pass ("Typing? Bro... 2026 mein bhi?")
    #    3.60 - 5.20s : Opening filter ("Ab sab kuch effortless.")
    #    5.25s        : BEAT DROP ("Meet Vaani. Aapki awaaz, kahin bhi type.")
    #    5.25 - 42.1s : Full energy groove ducked ~12dB cleanly under speech
    #    42.1 - 43.4s : Brief half-beat tension drop right before "Vaani. Kuch bhi bolo..."
    #    43.4 - 49.5s : Warm closing lift + smooth tail fade
    duck = 0.0
    atk = 1.0 - math.exp(-1.0 / (0.035 * SR))
    rel = 1.0 - math.exp(-1.0 / (0.26 * SR))
    lp_l = 0.0
    lp_r = 0.0

    for i in range(TOTAL_SAMPLES):
        t = i / SR
        tgt = 1.0 if vo_env[i] > 0.035 else 0.0
        duck += (tgt - duck) * (atk if tgt > duck else rel)
        duck_g = 1.0 - duck * 0.72  # ~11-12 dB smooth ducking under voice

        if t < 3.55:
            sec_g = 0.22
            cutoff = 0.045
        elif t < 5.20:
            p = (t - 3.55) / 1.65
            sec_g = 0.24 + p * 0.12
            cutoff = 0.06 + p * 0.45
        elif 42.05 <= t < 42.55:
            sec_g = 0.03  # crisp breath before "Typing band, bolna shuru"
            cutoff = 0.25
        elif 46.20 <= t < 49.50:
            p = max(0.0, (49.50 - t) / 3.30)
            sec_g = 0.30 * (p ** 0.85)
            cutoff = 0.55 + 0.45 * p
        else:
            sec_g = 0.35
            cutoff = 1.0

        bi = i % bed_n
        raw_l = bed[2 * bi]
        raw_r = bed[2 * bi + 1]
        lp_l += (raw_l - lp_l) * cutoff
        lp_r += (raw_r - lp_r) * cutoff
        g = sec_g * duck_g
        mix[2 * i] += lp_l * g
        mix[2 * i + 1] += lp_r * g

    # 4. Crisp licensed SFX hits exact-synced to VO beats (shifted +0.50s)
    def load_sfx(rel_path: str, tag: str) -> list[float]:
        dst = TMP_DIR / f"{tag}.wav"
        decode_to_wav(ROOT / "public" / rel_path, dst)
        return trim_norm(read_wav_stereo(dst), 0.72)

    whoosh = load_sfx("sfx/kenney-rpg-cloth1.ogg", "whoosh")
    pop = load_sfx("sfx/mixkit-3124.wav", "pop")
    key_click = load_sfx("sfx/mixkit-1125.wav", "key")
    impact = load_sfx("sfx/mixkit-2070.wav", "impact")

    # Scene transitions (VO offset +0.50s)
    for ts in (3.55, 5.15, 7.75, 8.75, 14.55, 25.05, 32.75, 37.35, 42.15, 45.90):
        mix_at(mix, whoosh, ts, 0.24)

    # Beat drop & orb bloom ("Meet Vaani")
    mix_at(mix, impact, 5.22, 0.36)
    add_shimmer(mix, 5.28, 0.75, 0.14)

    # "Alt dabao" key click & cursor pop
    mix_at(mix, key_click, 8.95, 0.38)
    mix_at(mix, pop, 9.15, 0.26)

    # Language chip flips ("Japanese", "Korean", "French")
    mix_at(mix, pop, 15.10, 0.18)
    mix_at(mix, pop, 16.90, 0.18)
    mix_at(mix, pop, 18.90, 0.18)

    # Clarity "Samjhao dabao" pop + shimmer
    mix_at(mix, key_click, 34.45, 0.26)
    add_shimmer(mix, 34.60, 0.50, 0.10)

    # Riser into closing "Typing band, bolna shuru"
    add_riser(mix, 40.35, 1.75, 0.13)
    mix_at(mix, impact, 42.20, 0.30)

    # Orb -> logo closing shimmer ("Vaani.")
    add_shimmer(mix, 44.30, 0.90, 0.14)

    # Clean linear peak normalization (no distortion!)
    peak = max((abs(x) for x in mix), default=1.0)
    norm = min(1.0, 0.92 / max(peak, 1e-6))
    mix = [x * norm for x in mix]
    out_wav = OUT_DIR / "user-launch-mix.wav"
    write_wav_stereo(out_wav, mix)
    print(f"OK {out_wav.name} {DUR_S:.2f}s peak={peak:.3f} norm={norm:.3f}")


if __name__ == "__main__":
    main()
