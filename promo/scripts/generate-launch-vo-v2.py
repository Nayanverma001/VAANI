import asyncio
import json
import math
import struct
import subprocess
import wave
from pathlib import Path
import edge_tts

VOICE = "en-US-AriaNeural"
RATE = "+6%"
PITCH = "+3Hz"

PROMO_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = PROMO_DIR / "public" / "audio" / "launch-v2"
MANIFEST_PATH = PROMO_DIR / "src" / "cinetic" / "vo-manifest.json"
OUT_DIR.mkdir(parents=True, exist_ok=True)
MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)

# Tight, excited, conversational launch copy — zero dry corporate tone!
SCENES = [
    {
        "id": "c1-hook",
        "text": "Ugh — typing is way too slow! Especially when you think in Hindi, and write in English.",
        "pad_after_ms": 220,
    },
    {
        "id": "c2-reveal",
        "text": "Meet Vaani! Your AI voice workspace for Windows — and trust me, it feels like magic!",
        "pad_after_ms": 260,
    },
    {
        "id": "c3-dictation",
        "text": "Just hold Right Alt and talk naturally — in Hindi, Tamil, Marathi, or Hinglish. Let go, and crisp English types straight into any app!",
        "pad_after_ms": 240,
    },
    {
        "id": "c4-languages",
        "text": "Switch scripts and tones in one tap! Native or Hinglish — casual, formal, or totally polished!",
        "pad_after_ms": 220,
    },
    {
        "id": "c5-clarity",
        "text": "Hit a confusing clause or error log? Highlight it, tap Alt Q, and boom — Clarity breaks it down right on your screen!",
        "pad_after_ms": 240,
    },
    {
        "id": "c6-meeting",
        "text": "And inside live meetings? I translate both sides in real time, match male and female voices, and kill echoes completely!",
        "pad_after_ms": 240,
    },
    {
        "id": "c7-notes",
        "text": "The moment your call wraps, your summary and action items are ready! Oh, and I even fix typos as you type — zero hotkeys needed.",
        "pad_after_ms": 260,
    },
    {
        "id": "c8-constellation",
        "text": "No word limits. Zero audio saved. Bring free API keys — or run completely offline with local Whisper and Ollama!",
        "pad_after_ms": 260,
    },
    {
        "id": "c9-outro",
        "text": "Stop typing everything. Speak once — write everywhere! Vaani is launching soon!",
        "pad_after_ms": 1800,
    },
]


def find_bin(name: str) -> str:
    pnpm_dir = PROMO_DIR / "node_modules" / ".pnpm"
    matches = list(pnpm_dir.rglob(f"{name}.exe"))
    return str(matches[0]) if matches else name


def probe_duration_ms(ffprobe: str, path: Path) -> int:
    out = subprocess.check_output(
        [
            ffprobe,
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return max(400, round(float(out) * 1000))


def trim_and_normalize_wav(wav_path: Path, target_peak: float = 0.84) -> None:
    with wave.open(str(wav_path), "rb") as wf:
        params = wf.getparams()
        raw = wf.readframes(params.nframes)
    samples = list(struct.unpack(f"<{len(raw)//2}h", raw))
    ch = params.nchannels
    frames = len(samples) // ch
    if frames <= 0:
        return

    # Find speech bounds (threshold ~0.008 of full scale) with generous 35ms head / 60ms tail padding
    thresh = 260
    first = 0
    for f in range(frames):
        base = f * ch
        if max(abs(samples[base]), abs(samples[base + ch - 1])) > thresh:
            first = max(0, f - int(params.framerate * 0.035))
            break
    last = frames - 1
    for f in range(frames - 1, first, -1):
        base = f * ch
        if max(abs(samples[base]), abs(samples[base + ch - 1])) > thresh:
            last = min(frames - 1, f + int(params.framerate * 0.06))
            break

    trimmed = samples[first * ch : (last + 1) * ch]
    peak = max((abs(s) for s in trimmed), default=1)
    gain = min(2.2, (32767.0 * target_peak) / max(1, peak))
    fade_n = int(params.framerate * 0.012)
    out_frames = len(trimmed) // ch
    out = []
    for f in range(out_frames):
        env = 1.0
        if f < fade_n:
            env = f / max(1, fade_n)
        elif f > out_frames - fade_n:
            env = (out_frames - f) / max(1, fade_n)
        for c in range(ch):
            v = int(max(-32767, min(32767, round(trimmed[f * ch + c] * gain * env))))
            out.append(v)

    with wave.open(str(wav_path), "wb") as wf:
        wf.setparams(params)
        wf.writeframes(struct.pack(f"<{len(out)}h", *out))


async def generate_scene(scene: dict, ffmpeg: str, ffprobe: str) -> dict:
    mp3_path = OUT_DIR / f"{scene['id']}.mp3"
    wav_path = OUT_DIR / f"{scene['id']}.wav"
    comm = edge_tts.Communicate(scene["text"], VOICE, rate=RATE, pitch=PITCH)
    await comm.save(str(mp3_path))

    # Pure decode to clean 48kHz stereo PCM WAV (no broken filter flags on slim ffmpeg)
    subprocess.check_call(
        [
            ffmpeg,
            "-v",
            "error",
            "-y",
            "-i",
            str(mp3_path),
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(wav_path),
        ]
    )
    mp3_path.unlink(missing_ok=True)
    trim_and_normalize_wav(wav_path, target_peak=0.84)
    dur_ms = probe_duration_ms(ffprobe, wav_path)
    return {
        "id": scene["id"],
        "file": f"audio/launch-v2/{scene['id']}.wav",
        "text": scene["text"],
        "audioMs": dur_ms,
        "padAfterMs": scene["pad_after_ms"],
        "totalMs": dur_ms + scene["pad_after_ms"],
    }


async def main() -> None:
    ffmpeg = find_bin("ffmpeg")
    ffprobe = find_bin("ffprobe")
    fps = 30
    beat_frames = 15  # 120 BPM = 0.5s = 15 frames at 30 fps!
    cursor = 0
    scenes_out = []

    for scene in SCENES:
        meta = await generate_scene(scene, ffmpeg, ffprobe)
        # Snap every cut cleanly onto the 120 BPM beat grid (multiple of 15 frames)
        raw_frames = round((meta["totalMs"] / 1000.0) * fps)
        snapped = max(75, ((raw_frames + beat_frames - 1) // beat_frames) * beat_frames)
        meta["startFrame"] = cursor
        meta["durationFrames"] = snapped
        cursor += snapped
        scenes_out.append(meta)
        print(f"  {meta['id']}: {meta['audioMs']}ms -> {snapped}f (start {meta['startFrame']}, {snapped/fps:.2f}s)")

    manifest = {
        "voice": VOICE,
        "rate": RATE,
        "pitch": PITCH,
        "bpm": 120,
        "fps": fps,
        "totalFrames": cursor,
        "totalSeconds": round(cursor / fps, 2),
        "scenes": scenes_out,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote {MANIFEST_PATH} — {manifest['totalSeconds']}s / {cursor} frames")


if __name__ == "__main__":
    asyncio.run(main())
