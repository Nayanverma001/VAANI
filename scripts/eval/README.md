# Flow Provider Comparison & Evaluation

Use this tool to compare **Sarvam AI**, **Groq (Whisper + Qwen)**, and **Google Gemini (Flash-Lite)** side by side on speed, accuracy (word similarity), and estimated cost using your real voice recordings.

## 1. Add Your Sample WAV Clips

Record 5 short voice clips (Hindi -> English, English -> English, Tamil -> Hinglish, Marathi -> English, Hinglish -> Hinglish) and place them inside `scripts/eval/samples/` matching the filenames in `scripts/eval/samples/manifest.json`:

- `hindi-to-english.wav`
- `english-to-english.wav`
- `tamil-to-hinglish.wav`
- `marathi-to-english.wav`
- `hinglish-cleanup.wav`

Any clip you haven't recorded yet automatically runs its LLM cleanup/translation test using `fallbackTranscript` in `manifest.json`, while every `.wav` file present runs the full end-to-end STT + LLM pipeline.

## 2. Run the Benchmark

```powershell
pnpm eval
```

Optional flags:
- `--mock`: run locally without making network API calls (verifies script & manifest).
- `--case=hindi-to-english`: evaluate one specific test case ID.
- `--save`: write the Markdown comparison table to `scripts/eval/last-report.md`.
