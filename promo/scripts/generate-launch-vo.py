import asyncio
import json
import os
import subprocess
from pathlib import Path
import edge_tts

VOICE = "en-IN-NeerjaExpressiveNeural"
RATE = "+18%"
PITCH = "+0Hz"

PROMO_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = PROMO_DIR / "public" / "audio" / "launch"
MANIFEST_PATH = PROMO_DIR / "src" / "launch" / "vo-manifest.json"
OUT_DIR.mkdir(parents=True, exist_ok=True)
MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)

SCENES = [
    {
        "id": "s1-hook",
        "text": "Typing slows you down. We just fixed it.",
        "pad_after_ms": 240,
    },
    {
        "id": "s2-reveal",
        "text": "Hi, I'm Vaani. Your voice workspace for Windows.",
        "pad_after_ms": 260,
    },
    {
        "id": "s3-dictation",
        "text": "Hold Right Alt and speak in Hindi, Tamil, Marathi, or Hinglish. Clean text types into any app.",
        "pad_after_ms": 280,
    },
    {
        "id": "s4-languages",
        "text": "Switch languages, scripts, and tones instantly. Native or Hinglish. Casual, formal, or polished.",
        "pad_after_ms": 240,
    },
    {
        "id": "s5-clarity",
        "text": "Stuck on a clause or error log? Highlight it, press Alt Q, and Clarity explains it on screen.",
        "pad_after_ms": 260,
    },
    {
        "id": "s6-meeting",
        "text": "In live meetings, translate both sides, match male and female voices, and keep echoes out.",
        "pad_after_ms": 260,
    },
    {
        "id": "s7-notes",
        "text": "Get crisp summaries and action items after every call. Plus automatic spelling fixes as you type.",
        "pad_after_ms": 260,
    },
    {
        "id": "s8-privacy",
        "text": "No word limits. Zero audio saved. Bring free keys, or run offline with Whisper and Ollama.",
        "pad_after_ms": 280,
    },
    {
        "id": "s9-outro",
        "text": "Speak once. Write everywhere. Vaani — launching soon.",
        "pad_after_ms": 1100,
    },
]


def find_ffprobe() -> str:
    pnpm_dir = PROMO_DIR / "node_modules" / ".pnpm"
    matches = list(pnpm_dir.rglob("ffprobe.exe"))
    if matches:
        return str(matches[0])
    return "ffprobe"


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
    return max(500, round(float(out) * 1000))


async def generate_clip(scene: dict, ffprobe: str) -> dict:
    mp3_path = OUT_DIR / f"{scene['id']}.mp3"
    communicate = edge_tts.Communicate(
        scene["text"],
        VOICE,
        rate=RATE,
        pitch=PITCH,
    )
    await communicate.save(str(mp3_path))
    duration_ms = probe_duration_ms(ffprobe, mp3_path)
    return {
        "id": scene["id"],
        "file": f"audio/launch/{scene['id']}.mp3",
        "text": scene["text"],
        "audioMs": duration_ms,
        "padAfterMs": scene["pad_after_ms"],
        "totalMs": duration_ms + scene["pad_after_ms"],
    }


async def main() -> None:
    ffprobe = find_ffprobe()
    print(f"Using ffprobe: {ffprobe}")
    fps = 30
    results = []
    cursor_frame = 0
    for scene in SCENES:
        meta = await generate_clip(scene, ffprobe)
        frames = max(60, round((meta["totalMs"] / 1000.0) * fps))
        meta["startFrame"] = cursor_frame
        meta["durationFrames"] = frames
        cursor_frame += frames
        results.append(meta)
        print(f"  {meta['id']}: {meta['audioMs']}ms audio -> {frames} frames (start {meta['startFrame']})")

    manifest = {
        "voice": VOICE,
        "rate": RATE,
        "fps": fps,
        "totalFrames": cursor_frame,
        "totalSeconds": round(cursor_frame / fps, 2),
        "scenes": results,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote manifest: {MANIFEST_PATH} ({manifest['totalSeconds']}s / {cursor_frame} frames)")


if __name__ == "__main__":
    asyncio.run(main())
