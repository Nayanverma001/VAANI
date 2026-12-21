export const APP_NAME = "Flow";
export const BRAND_NAME = "Vaani";
export const APP_VERSION = "0.3.0";

export type {
  CorrectionLevel,
  LanguageOption,
  OutputScript,
  WritingStyle,
} from "./types/dictation.js";

export type {
  DictationHistoryEntry,
  InsertionMethod,
  NewDictationHistoryEntry,
} from "./types/history.js";

export type {
  ApiKeyProvider,
  AppSettings,
  BackgroundStyle,
  FontStyle,
  HotkeyMode,
  OrbStyle,
  ProviderPreference,
  ThemeMode,
} from "./types/settings.js";

export {
  API_KEY_PROVIDERS,
  DEFAULT_APP_SETTINGS,
  SUPPORTED_MEETING_MARK_HOTKEYS,
  SUPPORTED_SAMJHAO_HOTKEYS,
  normalizeHexColor,
  normalizeSettings,
} from "./types/settings.js";

export type {
  MeetingActionItem,
  MeetingMode,
  MeetingSegment,
  MeetingSpeakerProfile,
  MeetingStatus,
  MeetingSummary,
  MeetingTrackRole,
  SavedMeetingRecord,
} from "./types/meeting.js";
export {
  SPEAKER_COLOR_PALETTE,
  VALID_MEETING_MODES,
} from "./types/meeting.js";

export type {
  MeetingSegmenterOptions,
  SegmentedPhrase,
} from "./meeting/segmenter.js";
export { MeetingAudioSegmenter } from "./meeting/segmenter.js";

export type { MeetingSessionSnapshot } from "./meeting/session.js";
export {
  MeetingSessionModel,
  resolveEffectiveMeetingOutput,
} from "./meeting/session.js";

export type { MeetingSummaryPromptInput } from "./prompts/summary-prompt.js";
export { buildMeetingSummaryPrompt } from "./prompts/summary-prompt.js";

export type { SummarizeMeetingResult } from "./meeting/summary-service.js";
export {
  parseAndValidateSummaryJson,
  summarizeMeetingWithFallback,
} from "./meeting/summary-service.js";

export type { BuildInterpretPromptInput } from "./prompts/interpret-prompt.js";
export {
  buildInterpretPrompt,
  hasNonLatinScriptGlyphs,
  normalizeMeetingLangCode,
  shouldSkipInterpretation,
} from "./prompts/interpret-prompt.js";

export type {
  InterpretSegmentInput,
  InterpretSegmentResult,
} from "./meeting/interpreter.js";
export { interpretSegmentWithFallback } from "./meeting/interpreter.js";

export type { AcousticVector } from "./meeting/diarizer.js";
export {
  AcousticSpeakerDiarizer,
  extractAcousticProfile,
} from "./meeting/diarizer.js";

export type { VoiceGender } from "./meeting/voice-gender.js";
export {
  SpeakerGenderTracker,
  classifyGenderFromPitchHz,
  estimateVoicePitchHz,
} from "./meeting/voice-gender.js";

export type {
  SessionVoiceProfile,
  TtsProvider,
  TtsSynthesizeRequest,
  TtsSynthesizeResult,
} from "./voice/tts-types.js";
export {
  FEMALE_FLASH_SPEAKERS,
  FEMALE_V3_SPEAKERS,
  MALE_FLASH_SPEAKERS,
  MALE_V3_SPEAKERS,
  NEUTRAL_FLASH_SPEAKERS,
  NEUTRAL_V3_SPEAKERS,
  selectNeutralSpeakerForSlot,
  selectSpeakerByGender,
} from "./voice/tts-types.js";

export type { SarvamTtsOptions } from "./voice/sarvam-tts.js";
export {
  SarvamTtsProvider,
  resolveSarvamTtsLanguageCode,
} from "./voice/sarvam-tts.js";

export type {
  SarvamStreamingTtsOptions,
  WebSocketLike,
} from "./voice/sarvam-tts-ws.js";
export { SarvamStreamingTtsClient } from "./voice/sarvam-tts-ws.js";

export type { CreateSarvamVoiceResult } from "./voice/sarvam-voice-clone.js";
export { createSarvamClonedVoice } from "./voice/sarvam-voice-clone.js";

export type {
  SpeechPlaybackItem,
  SpeechPlaybackQueueOptions,
} from "./voice/playback-queue.js";
export { MeetingSpeechPlaybackQueue } from "./voice/playback-queue.js";

export type {
  ExplainChunk,
  ExplainLevel,
  ExplainProvider,
  ExplainProviderResult,
  ExplainRequest,
  ExplainResult,
  ExplainTurn,
} from "./types/explain.js";
export {
  MAX_SAMJHAO_FOLLOWUP_TURNS,
  MAX_SAMJHAO_TEXT_CHARS,
  VALID_EXPLAIN_LEVELS,
} from "./types/explain.js";

export type { BuiltExplainPrompt, BuildExplainPromptInput } from "./prompts/explain-prompt.js";
export { buildExplainPrompt } from "./prompts/explain-prompt.js";

export type {
  GeminiExplainProviderOptions,
  GroqExplainProviderOptions,
} from "./explain/explain-service.js";
export {
  ExplainService,
  GeminiExplainProvider,
  GroqExplainProvider,
  InMemoryExplainCache,
  ThinkTagStripper,
  stripThinkTags,
} from "./explain/explain-service.js";

export type {
  ApiKeyStatus,
  SecretStore,
  SettingsStore,
} from "./storage/settings-store.js";

export {
  SAME_AS_SPOKEN_CODE,
  SUPPORTED_LANGUAGES,
  findLanguageByCode,
  isSarvamSupportedLanguage,
} from "./languages/supported.js";

export type {
  AudioEvaluation,
  AudioEvaluationOptions,
  AudioLevels,
  AudioRejectionReason,
  WavAudioChunk,
} from "./audio/wav.js";

export {
  DEFAULT_STT_CHUNK_MS,
  TARGET_AUDIO_SAMPLE_RATE,
  calculateAudioLevels,
  downsampleFloat32,
  encodeWavMono16Bit,
  evaluateRecordedAudio,
  splitWavIntoChunks,
} from "./audio/wav.js";

export type { HotkeyTransition } from "./hotkey/state-machine.js";
export { HotkeyStateMachine } from "./hotkey/state-machine.js";

export type {
  DictionaryEntry,
  NewDictionaryEntry,
} from "./dictionary/dictionary.js";
export {
  applyDictionaryReplacements,
  buildKeytermsList,
} from "./dictionary/dictionary.js";

export type { DictionarySuggestion } from "./dictionary/learning.js";
export {
  extractDictionarySuggestions,
  tokenizeWords,
} from "./dictionary/learning.js";

export type {
  ActiveWindowInfo,
  AppStyleRule,
  CustomStyle,
  NewAppStyleRule,
  NewCustomStyle,
  ResolvedDictationConfig,
} from "./types/styles.js";
export {
  formatActiveAppLabel,
  matchAppStyleRule,
  resolveEffectiveDictationConfig,
} from "./types/styles.js";

export type {
  BuiltTransformPrompt,
  PromptBuildInput,
} from "./prompts/transform-prompt.js";
export {
  buildTransformPrompt,
  chooseSmartSpeechPlan,
} from "./prompts/transform-prompt.js";

export type {
  ProviderFailureCode,
  SpeechMode,
  SpeechProvider,
  SpeechTranscribeRequest,
  SpeechTranscribeResult,
} from "./providers/types.js";
export { ProviderError } from "./providers/types.js";

export {
  SARVAM_REST_MAX_DURATION_MS,
  SARVAM_STT_ENDPOINT,
  SARVAM_STT_MODEL,
  SarvamSpeechProvider,
} from "./providers/sarvam-stt.js";

export {
  GROQ_STT_ENDPOINT,
  GROQ_STT_MODEL,
  GroqSpeechProvider,
} from "./providers/groq-stt.js";

export type { ProviderAttempt } from "./providers/fallback-runner.js";

export type { FallbackTranscribeOutput } from "./providers/fallback-stt.js";
export {
  orderSpeechProviders,
  transcribeWithFallback,
} from "./providers/fallback-stt.js";

export type {
  TextTransformProvider,
  TextTransformRequest,
  TextTransformResult,
} from "./providers/text-types.js";

export {
  GEMINI_INTERACTIONS_ENDPOINT,
  GEMINI_TEXT_MODEL,
  GeminiTextProvider,
} from "./providers/gemini-text.js";

export {
  GROQ_CHAT_ENDPOINT,
  GROQ_TEXT_MODEL,
  GroqTextProvider,
} from "./providers/groq-text.js";

export type { FallbackTransformOutput } from "./providers/fallback-text.js";
export {
  orderTextProviders,
  transformWithFallback,
} from "./providers/fallback-text.js";

export type {
  DictationLatencyBreakdown,
  DictationPipelineInput,
  DictationPipelineOutput,
} from "./pipeline/dictate-pipeline.js";
export { runDictationPipeline } from "./pipeline/dictate-pipeline.js";

export type {
  AutocorrectOptions,
  AutocorrectResult,
} from "./autocorrect/autocorrect.js";
export {
  CONTRACTION_MAP,
  DEFAULT_AUTOCORRECT_BLOCKED_APPS,
  DEFAULT_TYPO_MAP,
  HINGLISH_SAFE_WORDS,
  isAppBlockedForAutocorrect,
  resolveAutocorrectWord,
} from "./autocorrect/autocorrect.js";

export type { LocalWhisperSpeechProviderOptions } from "./providers/local-whisper-stt.js";
export {
  DEFAULT_LOCAL_STT_URL,
  LocalWhisperSpeechProvider,
} from "./providers/local-whisper-stt.js";

export type { OllamaTextProviderOptions } from "./providers/ollama-text.js";
export {
  DEFAULT_LOCAL_LLM_MODEL,
  DEFAULT_LOCAL_LLM_URL,
  OllamaTextProvider,
} from "./providers/ollama-text.js";

export type {
  EvalAccuracyResult,
  EvalCaseOutcome,
  EvalCostEstimate,
  EvalRouteSpec,
  EvalSampleCase,
} from "./eval/benchmark.js";
export {
  DEFAULT_EVAL_CASES,
  DEFAULT_EVAL_ROUTES,
  PROVIDER_REFERENCE_RATES,
  calculateWordAccuracy,
  estimateRouteCostUsd,
  formatEvalSummaryMarkdown,
  parseWavMetadata,
} from "./eval/benchmark.js";
