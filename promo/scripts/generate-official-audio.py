import asyncio
import json
import math
import os
import struct
import subprocess
import wave
from pathlib import Path
import edge_tts

ROOT = Path(r"C:\Users\NAYAN VERMA\.gemini\antigravity\scratch\flow\promo")
OUT_DIR = ROOT / "public" / "audio" / "official-v3"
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

VOICE = "en-US-AriaNeural"
RATE = "+11%"
PITCH = "+4Hz"
FPS = 30
BPM = 120
BEAT_FRAMES = 15  # 120 BPM @ 30fps
SR = 48000

SCENES = [
    ("o1-hook", "Still typing everything? Stop.", 220),
    ("o2-reveal", "Meet Vaani. Your voice — upgraded for Windows.", 240),
    ("o3-autotype", "Hold Right Alt, talk naturally, and watch clean text auto-type straight into any app.", 220),
    ("o4-langs", "Over twenty languages. Speak and type in Japanese, French, English, Hindi, or Marathi — instantly.", 240),
    ("o5-dict", "Add your own names and jargon to your custom dictionary — spelled right, every time.", 220),
    ("o6-custom", "Make it yours. Customize your voice, tone, themes, fonts, and living 3D orb.", 240),
    ("o7-meeting", "In live meetings, clone your voice and translate both sides — with zero echo.", 240),
    ("o8-more", "Plus Alt Q Clarity, zero-hotkey autocorrect, and full offline privacy with Whisper.", 220),
    ("o9-outro", "Speak once. Write everywhere. Vaani — launching now.", 1500),
]


def read_wav_stereo_float(path: Path) -> list[float]:
    with wave.open(str(path), "rb") as w:
        assert w.getframerate() == SR and w.getnchannels() == 2 and w.getsampwidth() == 2
        raw = w.readframes(w.getnframes())
    ints = struct.unpack(f"<{len(raw)//2}h", raw)
    return [x / 32768.0 for x in ints]


def write_wav_stereo_float(path: Path, samples: list[float]) -> None:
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


def trim_and_norm(samples: list[float], target_peak: float = 0.84) -> list[float]:
    n = len(samples) // 2
    thresh = 0.008
    first = 0
    for i in range(n):
        if abs(samples[2 * i]) > thresh or abs(samples[2 * i + 1]) > thresh:
            first = max(0, i - int(0.03 * SR))
            break
    last = n - 1
    for i in range(n - 1, -1, -1):
        if abs(samples[2 * i]) > thresh or abs(samples[2 * i + 1]) > thresh:
            last = min(n - 1, i + int(0.06 * SR))
            break
    trimmed = samples[2 * first : 2 * (last + 1)]
    peak = max((abs(x) for x in trimmed), default=1.0)
    gain = target_peak / max(peak, 1e-6)
    out = [x * gain for x in trimmed]
    # Short anti-click fades (12ms)
    fade = min(int(0.012 * SR), len(out) // 4)
    for i in range(fade):
        g = i / max(1, fade)
        out[2 * i] *= g
        out[2 * i + 1] *= g
        j = len(out) // 2 - 1 - i
        out[2 * j] *= g
        out[2 * j + 1] *= g
    return out


async def synth_all() -> None:
    for sid, text, _ in SCENES:
        mp3 = TMP_DIR / f"{sid}.mp3"
        comm = edge_tts.Communicate(text=text, voice=VOICE, rate=RATE, pitch=PITCH)
        await comm.save(str(mp3))


def mix_sfx_at(mix: list[float], sfx: list[float], frame_pos: int, gain: float) -> None:
    start_i = int((frame_pos / FPS) * SR)
    total_frames = len(mix) // 2
    sfx_frames = len(sfx) // 2
    for i in range(sfx_frames):
        idx = start_i + i
        if 0 <= idx < total_frames:
            mix[2 * idx] += sfx[2 * i] * gain
            mix[2 * idx + 1] += sfx[2 * i + 1] * gain


def main() -> None:
    asyncio.run(synth_all())

    manifest_scenes = []
    cursor_frame = 0
    vo_buffers: list[tuple[int, list[float]]] = []

    for sid, text, pad_ms in SCENES:
        mp3 = TMP_DIR / f"{sid}.mp3"
        wav_raw = TMP_DIR / f"{sid}-raw.wav"
        decode_to_wav(mp3, wav_raw)
        clean = trim_and_norm(read_wav_stereo_float(wav_raw), 0.84)
        audio_ms = int(round((len(clean) / 2) / SR * 1000))
        total_ms = audio_ms + pad_ms
        raw_frames = math.ceil((total_ms / 1000.0) * FPS)
        snapped = math.ceil(raw_frames / BEAT_FRAMES) * BEAT_FRAMES
        vo_buffers.append((cursor_frame, clean))
        manifest_scenes.append(
            {
                "id": sid,
                "text": text,
                "audioMs": audio_ms,
                "startFrame": cursor_frame,
                "durationFrames": snapped,
            }
        )
        cursor_frame += snapped

    total_frames = cursor_frame
    total_samples = int(round((total_frames / FPS) * SR))
    mix = [0.0] * (total_samples * 2)
    vo_env = [0.0] * total_samples

    # Place VO clips slightly after cut (4 frames = 0.13s breath)
    for start_f, buf in vo_buffers:
        offset_s = int(((start_f + 3) / FPS) * SR)
        n = len(buf) // 2
        for i in range(n):
            idx = offset_s + i
            if 0 <= idx < total_samples:
                l = buf[2 * i]
                r = buf[2 * i + 1]
                mix[2 * idx] += l
                mix[2 * idx + 1] += r
                vo_env[idx] = max(vo_env[idx], abs(l), abs(r))

    # Smooth sidechain envelope for bright Mixkit bed.mp3 (starts at 2.13s)
    bed_wav = TMP_DIR / "bed.wav"
    decode_to_wav(ROOT / "public" / "music" / "bed.mp3", bed_wav, start_s=2.13)
    bed = read_wav_stereo_float(bed_wav)
    bed_n = len(bed) // 2

    duck = 0.0
    attack = 1.0 - math.exp(-1.0 / (0.045 * SR))
    release = 1.0 - math.exp(-1.0 / (0.32 * SR))
    fade_out_n = int(1.6 * SR)

    for i in range(total_samples):
        target = 1.0 if vo_env[i] > 0.04 else 0.0
        coeff = attack if target > duck else release
        duck += (target - duck) * coeff
        g = 0.34 * (1.0 - duck * 0.62)  # energetic 0.34 in gaps, crisp 0.13 under voice
        if i > total_samples - fade_out_n:
            g *= max(0.0, (total_samples - i) / fade_out_n)
        bi = i % bed_n
        mix[2 * i] += bed[2 * bi] * g
        mix[2 * i + 1] += bed[2 * bi + 1] * g

    # Studio SFX hits on exact scene cuts & key clicks (zero synthetic phase clicks!)
    def load_sfx(rel: str, tag: str) -> list[float]:
        dst = TMP_DIR / f"{tag}.wav"
        decode_to_wav(ROOT / "public" / rel, dst)
        return trim_and_norm(read_wav_stereo_float(dst), 0.72)

    sfx_whoosh = load_sfx("sfx/kenney-rpg-cloth1.ogg", "whoosh")
    sfx_click = load_sfx("sfx/mixkit-3124.wav", "click")
    sfx_hard = load_sfx("sfx/mixkit-2997.wav", "hard")
    sfx_impact = load_sfx("sfx/mixkit-2070.wav", "impact")

    for i, sc in enumerate(manifest_scenes):
        sf = sc["startFrame"]
        if i == 1:
            mix_sfx_at(mix, sfx_impact, sf, 0.34)
        elif i >= 2:
            mix_sfx_at(mix, sfx_whoosh, max(0, sf - 3), 0.24)
        if sc["id"] == "o3-autotype":
            mix_sfx_at(mix, sfx_hard, sf + 18, 0.28)
            mix_sfx_at(mix, sfx_click, sf + 88, 0.24)
        elif sc["id"] == "o4-langs":
            for k in (18, 42, 66, 90, 114):
                mix_sfx_at(mix, sfx_click, sf + k, 0.16)
        elif sc["id"] == "o5-dict":
            mix_sfx_at(mix, sfx_hard, sf + 48, 0.26)
        elif sc["id"] == "o6-custom":
            mix_sfx_at(mix, sfx_click, sf + 32, 0.22)
            mix_sfx_at(mix, sfx_click, sf + 72, 0.22)
        elif sc["id"] == "o9-outro":
            mix_sfx_at(mix, sfx_impact, sf + 2, 0.32)

    # Clean linear peak normalization to -0.8 dBFS (zero clipping!)
    peak = max((abs(x) for x in mix), default=1.0)
    norm = min(1.0, 0.91 / max(peak, 1e-6))
    mix = [x * norm for x in mix]

    master = OUT_DIR / "official-mix.wav"
    write_wav_stereo_float(master, mix)

    manifest = {
        "voice": VOICE,
        "rate": RATE,
        "pitch": PITCH,
        "bpm": BPM,
        "fps": FPS,
        "totalFrames": total_frames,
        "totalSeconds": round(total_frames / FPS, 2),
        "peakBeforeNorm": round(peak, 3),
        "scenes": manifest_scenes,
    }
    (ROOT / "src" / "official" / "vo-manifest.json").parent.mkdir(parents=True, exist_ok=True)
    (ROOT / "src" / "official" / "vo-manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"OK total={total_frames}f ({manifest['totalSeconds']}s) peak={peak:.3f} norm={norm:.3f}")


if __name__ == "__main__":
    main()
