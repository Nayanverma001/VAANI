import { readFile, writeFile } from "node:fs/promises";
import electron, { type BrowserWindow } from "electron";
import {
  BRAND_NAME,
  APP_VERSION,
  VALID_EXPLAIN_LEVELS,
  VALID_MEETING_MODES,
  createSarvamClonedVoice,
  resolveEffectiveMeetingOutput,
  type ActiveWindowInfo,
  type ApiKeyProvider,
  type AppSettings,
  type AppStyleRule,
  type CustomStyle,
  type DictationHistoryEntry,
  type DictionaryEntry,
  type ExplainLevel,
  type MeetingMode,
  type MeetingTrackRole,
  type NewAppStyleRule,
  type NewCustomStyle,
  type NewDictionaryEntry,
  type SavedMeetingRecord,
} from "@flow/core";
import {
  IPC_CHANNELS,
  type ApiKeySourceMap,
  type AutocorrectStats,
  type CustomAssetUploadResult,
  type CustomAssetsInfo,
  type DesktopAppInfo,
  type DictateAudioPayload,
  type DictateIpcResult,
  type HotkeyStatus,
  type ImportEnvKeysResult,
  type LocalEngineStatus,
  type MeetingCommand,
  type MeetingExportResult,
  type MeetingPlayAudioEvent,
  type MeetingViewState,
  type MicPermissionStatus,
  type OsReadinessStatus,
  type PillStatus,
  type PillViewState,
  type PrivacySettingsTarget,
  type RecordingCommand,
  type SamjhaoStreamChunkEvent,
  type SamjhaoViewState,
  type UndoInsertionResult,
  type VoiceEnrollmentResult,
} from "../shared/ipc.js";
import type { ActiveWindowService } from "./active-window.js";
import type { CustomAssetsStore } from "./custom-assets.js";
import { parseEnvApiKeys } from "./env.js";
import type { FlowDatabase } from "./db.js";
import type { HotkeyService } from "./hotkey-service.js";
import type { TextInserterService } from "./inserter-service.js";
import {
  getNextQuickLanguage,
  getNextWritingStyle,
  type PillStateController,
} from "./pill-controller.js";
import {
  computeOsReadinessStatus,
  resolvePrivacySettingsUrl,
} from "./readiness.js";
import type { MeetingController } from "./meeting/meeting-controller.js";
import type { SamjhaoController } from "./samjhao-controller.js";
import type { EncryptedSecretStore } from "./secret-store.js";
import { probeLocalEngines, runDesktopDictation } from "./transcriber.js";
import type {
  MeetingOverlayWindowController,
  SamjhaoWindowController,
} from "./windows.js";

const { app, BrowserWindow: ElectronBrowserWindow, clipboard, dialog, ipcMain, shell, systemPreferences } = electron;

const isExplainLevel = (value: unknown): value is ExplainLevel =>
  typeof value === "string" &&
  (VALID_EXPLAIN_LEVELS as readonly string[]).includes(value);

const isMeetingMode = (value: unknown): value is MeetingMode =>
  typeof value === "string" &&
  (VALID_MEETING_MODES as readonly string[]).includes(value);

const isTrackRole = (value: unknown): value is MeetingTrackRole =>
  value === "me" || value === "others";

interface IpcDependencies {
  db: FlowDatabase;
  customAssets?: CustomAssetsStore;
  secrets: EncryptedSecretStore;
  hotkeyService: HotkeyService;
  inserter: TextInserterService;
  pillController: PillStateController;
  samjhaoController: SamjhaoController;
  samjhaoWindow: SamjhaoWindowController;
  meetingController: MeetingController;
  meetingOverlayWindow: MeetingOverlayWindowController;
  handleSamjhaoVoiceFollowUp?: (
    wavBytes: Uint8Array,
    durationMs: number
  ) => Promise<void>;
  activeWindow: ActiveWindowService;
  getCapturedRecordingWindow: () => Promise<ActiveWindowInfo | undefined>;
  getMainWindow: () => BrowserWindow;
  showMainWindow: () => void;
  getAutocorrectStats?: () => AutocorrectStats;
  onSettingsUpdated: (settings: AppSettings) => void;
}

/**
 * Registers IPC handlers connecting the Main UI and Floating Pill to SQLite, Keychain, Hotkeys, and AI pipeline.
 */
export function registerIpcHandlers(deps: IpcDependencies): void {
  const applySettingsUpdate = (patch: Partial<AppSettings>): AppSettings => {
    const updated = deps.db.updateSettings(patch);
    deps.onSettingsUpdated(updated);
    broadcastSettings(deps.getMainWindow(), updated);
    return updated;
  };

  ipcMain.handle(
    IPC_CHANNELS.APP_GET_INFO,
    (): DesktopAppInfo => ({
      name: BRAND_NAME,
      version: APP_VERSION,
      platform: process.platform,
    })
  );

  ipcMain.handle(
    IPC_CHANNELS.CLIPBOARD_WRITE_TEXT,
    (_event, text: unknown): boolean => {
      if (typeof text !== "string") return false;
      try {
        clipboard.writeText(text);
        return true;
      } catch {
        return false;
      }
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.LOCAL_ENGINE_CHECK,
    async (): Promise<LocalEngineStatus> => {
      return probeLocalEngines(deps.db.getSettings());
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.AUTOCORRECT_GET_STATS,
    (): AutocorrectStats => {
      if (deps.getAutocorrectStats) {
        return deps.getAutocorrectStats();
      }
      return {
        enabled: deps.db.getSettings().autocorrectEnabled,
        fixedCount: 0,
      };
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.ASSETS_GET_CUSTOM,
    async (): Promise<CustomAssetsInfo> => {
      if (!deps.customAssets) return {};
      const s = deps.db.getSettings();
      return deps.customAssets.getInfo({
        backgroundName: s.customBackgroundName,
        fontName: s.customFontName,
      });
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.ASSETS_UPLOAD_BACKGROUND,
    async (): Promise<CustomAssetUploadResult> => {
      if (!deps.customAssets) {
        return { canceled: false, error: "Custom assets store unavailable." };
      }
      try {
        const picker = await dialog.showOpenDialog(deps.getMainWindow(), {
          title: "Choose Custom Wallpaper / Background",
          buttonLabel: "Use Wallpaper",
          properties: ["openFile"],
          filters: [
            { name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif"] },
          ],
        });
        if (picker.canceled || picker.filePaths.length === 0 || !picker.filePaths[0]) {
          return { canceled: true };
        }
        const saved = await deps.customAssets.saveWallpaper(picker.filePaths[0]);
        applySettingsUpdate({
          backgroundStyle: "custom",
          customBackgroundName: saved.displayName,
        });
        const s = deps.db.getSettings();
        return {
          canceled: false,
          assets: await deps.customAssets.getInfo({
            backgroundName: s.customBackgroundName,
            fontName: s.customFontName,
          }),
        };
      } catch (error) {
        return {
          canceled: false,
          error: error instanceof Error ? error.message : "Could not load wallpaper.",
        };
      }
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.ASSETS_CLEAR_BACKGROUND,
    async (): Promise<CustomAssetsInfo> => {
      if (!deps.customAssets) return {};
      await deps.customAssets.clearWallpaper();
      const s = deps.db.getSettings();
      applySettingsUpdate({
        customBackgroundName: undefined,
        ...(s.backgroundStyle === "custom" ? { backgroundStyle: "shape-waves" } : {}),
      });
      return deps.customAssets.getInfo({ fontName: s.customFontName });
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.ASSETS_UPLOAD_FONT,
    async (): Promise<CustomAssetUploadResult> => {
      if (!deps.customAssets) {
        return { canceled: false, error: "Custom assets store unavailable." };
      }
      try {
        const picker = await dialog.showOpenDialog(deps.getMainWindow(), {
          title: "Choose Custom Font (.ttf, .otf, .woff, .woff2)",
          buttonLabel: "Use Font",
          properties: ["openFile"],
          filters: [
            { name: "Fonts", extensions: ["ttf", "otf", "woff", "woff2"] },
          ],
        });
        if (picker.canceled || picker.filePaths.length === 0 || !picker.filePaths[0]) {
          return { canceled: true };
        }
        const saved = await deps.customAssets.saveFont(picker.filePaths[0]);
        applySettingsUpdate({
          fontStyle: "custom",
          customFontName: saved.displayName,
        });
        const s = deps.db.getSettings();
        return {
          canceled: false,
          assets: await deps.customAssets.getInfo({
            backgroundName: s.customBackgroundName,
            fontName: s.customFontName,
          }),
        };
      } catch (error) {
        return {
          canceled: false,
          error: error instanceof Error ? error.message : "Could not load font.",
        };
      }
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.ASSETS_CLEAR_FONT,
    async (): Promise<CustomAssetsInfo> => {
      if (!deps.customAssets) return {};
      await deps.customAssets.clearFont();
      const s = deps.db.getSettings();
      applySettingsUpdate({
        customFontName: undefined,
        ...(s.fontStyle === "custom" ? { fontStyle: "modern" } : {}),
      });
      return deps.customAssets.getInfo({ backgroundName: s.customBackgroundName });
    }
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, (): AppSettings => {
    return deps.db.getSettings();
  });

  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_UPDATE,
    (_event, patch: Partial<AppSettings>): AppSettings => {
      return applySettingsUpdate(patch ?? {});
    }
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_RESET, (): AppSettings => {
    const reset = deps.db.resetSettings();
    deps.onSettingsUpdated(reset);
    broadcastSettings(deps.getMainWindow(), reset);
    return reset;
  });

  ipcMain.handle(IPC_CHANNELS.KEYS_GET_STATUS, () => {
    return deps.secrets.getKeyStatus();
  });

  ipcMain.handle(IPC_CHANNELS.KEYS_GET_SOURCES, (): ApiKeySourceMap => {
    return deps.secrets.getKeySources();
  });

  ipcMain.handle(
    IPC_CHANNELS.KEYS_SET,
    (_event, provider: ApiKeyProvider, apiKey: string): ApiKeySourceMap => {
      deps.secrets.setKey(provider, apiKey);
      return deps.secrets.getKeySources();
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.KEYS_DELETE,
    (_event, provider: ApiKeyProvider): ApiKeySourceMap => {
      deps.secrets.deleteKey(provider);
      return deps.secrets.getKeySources();
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.KEYS_IMPORT_FILE,
    async (): Promise<ImportEnvKeysResult> => {
      try {
        const picker = await dialog.showOpenDialog(deps.getMainWindow(), {
          title: "Import Vaani API Keys (.env)",
          buttonLabel: "Import Keys",
          properties: ["openFile", "showHiddenFiles"],
          filters: [
            { name: "Environment files", extensions: ["env", "txt"] },
            { name: "All files", extensions: ["*"] },
          ],
        });

        if (picker.canceled || picker.filePaths.length === 0) {
          return { canceled: true, importedProviders: [] };
        }

        const filePath = picker.filePaths[0];
        if (!filePath) {
          return { canceled: true, importedProviders: [] };
        }

        const raw = await readFile(filePath, "utf8");
        const parsed = parseEnvApiKeys(raw);
        const entries = Object.entries(parsed) as Array<[ApiKeyProvider, string]>;
        if (entries.length === 0) {
          return {
            canceled: false,
            importedProviders: [],
            error:
              "No supported keys found in that file (expected SARVAM_API_KEY, GROQ_API_KEY, or GEMINI_API_KEY).",
          };
        }

        const importedProviders: ApiKeyProvider[] = [];
        for (const [provider, value] of entries) {
          deps.secrets.setKey(provider, value);
          importedProviders.push(provider);
        }

        return {
          canceled: false,
          importedProviders,
          sources: deps.secrets.getKeySources(),
        };
      } catch (error) {
        return {
          canceled: false,
          importedProviders: [],
          error:
            error instanceof Error
              ? error.message
              : "Could not import keys into OS keychain.",
        };
      }
    }
  );

  ipcMain.handle(IPC_CHANNELS.DICT_LIST, (): DictionaryEntry[] => {
    return deps.db.listDictionary();
  });

  ipcMain.handle(
    IPC_CHANNELS.DICT_ADD,
    (_event, entry: NewDictionaryEntry): DictionaryEntry => {
      return deps.db.addDictionaryEntry(entry);
    }
  );

  ipcMain.handle(IPC_CHANNELS.DICT_DELETE, (_event, id: string): void => {
    deps.db.deleteDictionaryEntry(id);
  });

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_LIST,
    (_event, limit?: number): DictationHistoryEntry[] => {
      return deps.db.listHistory(limit);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_UPDATE,
    (_event, id: string, finalText: string): DictationHistoryEntry | undefined => {
      const updated = deps.db.updateHistoryEntry(id, { finalText });
      broadcastHistoryChanged(deps.getMainWindow());
      return updated;
    }
  );

  ipcMain.handle(IPC_CHANNELS.HISTORY_DELETE, (_event, id: string): void => {
    deps.db.deleteHistoryEntry(id);
    broadcastHistoryChanged(deps.getMainWindow());
  });

  ipcMain.handle(IPC_CHANNELS.HISTORY_CLEAR, (): void => {
    deps.db.clearHistory();
    broadcastHistoryChanged(deps.getMainWindow());
  });

  ipcMain.handle(IPC_CHANNELS.STYLES_LIST, (): CustomStyle[] => {
    return deps.db.listCustomStyles();
  });

  ipcMain.handle(
    IPC_CHANNELS.STYLES_ADD,
    (_event, style: NewCustomStyle): CustomStyle => {
      return deps.db.addCustomStyle(style);
    }
  );

  ipcMain.handle(IPC_CHANNELS.STYLES_DELETE, (_event, id: string): void => {
    deps.db.deleteCustomStyle(id);
    const latestSettings = deps.db.getSettings();
    deps.onSettingsUpdated(latestSettings);
    broadcastSettings(deps.getMainWindow(), latestSettings);
  });

  ipcMain.handle(IPC_CHANNELS.APP_RULES_LIST, (): AppStyleRule[] => {
    return deps.db.listAppRules();
  });

  ipcMain.handle(
    IPC_CHANNELS.APP_RULES_ADD,
    (_event, rule: NewAppStyleRule): AppStyleRule => {
      return deps.db.addAppRule(rule);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.APP_RULES_TOGGLE,
    (_event, id: string, enabled: boolean): void => {
      deps.db.setAppRuleEnabled(id, Boolean(enabled));
    }
  );

  ipcMain.handle(IPC_CHANNELS.APP_RULES_DELETE, (_event, id: string): void => {
    deps.db.deleteAppRule(id);
  });

  ipcMain.handle(
    IPC_CHANNELS.ACTIVE_WINDOW_GET,
    async (): Promise<ActiveWindowInfo | undefined> => {
      return (await deps.activeWindow.capture({ preferExternal: true })) ??
        deps.activeWindow.getLastExternalWindow();
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.DICTATE_RUN,
    async (_event, payload: DictateAudioPayload): Promise<DictateIpcResult> => {
      deps.pillController.showProcessing();
      const targetWindow = payload.autoInsert
        ? await deps.getCapturedRecordingWindow()
        : undefined;

      const result = await runDesktopDictation(
        deps.db,
        deps.secrets,
        deps.inserter,
        payload,
        targetWindow
      );

      if (result.ok) {
        if (result.historyEntry) {
          broadcastHistoryChanged(deps.getMainWindow());
        }

        if (!result.output.finalText) {
          deps.pillController.setStatus("idle");
        } else if (result.insertion.attempted && !result.insertion.ok) {
          deps.pillController.showError(
            result.insertion.error ?? "Could not paste — copied instead"
          );
        } else {
          deps.pillController.showDone(
            result.insertion.attempted && result.insertion.ok ? "Typed" : "Ready"
          );
        }
      } else {
        deps.pillController.showError(result.errorMessage);
      }

      return result;
    }
  );

  ipcMain.handle(IPC_CHANNELS.DICTATE_UNDO, async (): Promise<UndoInsertionResult> => {
    return deps.inserter.undoLastInsertion();
  });

  ipcMain.handle(IPC_CHANNELS.HOTKEY_GET_STATUS, (): HotkeyStatus => {
    return deps.hotkeyService.getStatus();
  });

  ipcMain.handle(IPC_CHANNELS.RECORDING_TOGGLE_MANUAL, (): void => {
    deps.hotkeyService.toggleManualRecording();
  });

  ipcMain.handle(
    IPC_CHANNELS.RECORDING_SYNC_STATE,
    (_event, isRecording: boolean): void => {
      const settings = deps.db.getSettings();
      deps.hotkeyService.syncExternalRecordingState(
        Boolean(isRecording),
        settings.hotkeyMode
      );
      if (!isRecording && deps.pillController.getState().status === "listening") {
        deps.pillController.setStatus("idle");
      }
    }
  );

  ipcMain.handle(IPC_CHANNELS.MIC_GET_PERMISSION, (): MicPermissionStatus => {
    return readMicPermissionStatus();
  });

  ipcMain.handle(IPC_CHANNELS.MIC_REQUEST_PERMISSION, async (): Promise<boolean> => {
    if (process.platform === "darwin") {
      return systemPreferences.askForMediaAccess("microphone");
    }
    return true;
  });

  ipcMain.handle(IPC_CHANNELS.OS_READINESS_GET, (): OsReadinessStatus => {
    const hotkeyStatus = deps.hotkeyService.getStatus();
    const keyStatus = deps.secrets.getKeyStatus();
    const settings = deps.db.getSettings();
    const accessibilityGranted =
      process.platform === "darwin"
        ? systemPreferences.isTrustedAccessibilityClient(false)
        : true;
    const osLoginItemOpenAtLogin = app.isPackaged
      ? app.getLoginItemSettings().openAtLogin
      : settings.launchAtLogin;

    return computeOsReadinessStatus({
      platform: process.platform,
      isPackaged: app.isPackaged,
      micPermission: readMicPermissionStatus(),
      accessibilityGranted,
      hotkeyReady: hotkeyStatus.active,
      hotkeyError: hotkeyStatus.error,
      launchAtLoginSetting: settings.launchAtLogin,
      osLoginItemOpenAtLogin,
      hasSpeechKey: Boolean(keyStatus.sarvam || keyStatus.groq),
      hasTransformKey: Boolean(keyStatus.gemini || keyStatus.groq),
    });
  });

  ipcMain.handle(
    IPC_CHANNELS.OS_OPEN_PRIVACY_SETTINGS,
    async (_event, target: PrivacySettingsTarget): Promise<boolean> => {
      if (process.platform === "darwin" && target === "accessibility") {
        // Trigger macOS Accessibility prompt if not yet trusted
        systemPreferences.isTrustedAccessibilityClient(true);
      }
      const url = resolvePrivacySettingsUrl(target, process.platform);
      if (!url) return false;
      await shell.openExternal(url);
      return true;
    }
  );

  ipcMain.handle(IPC_CHANNELS.PILL_GET_STATE, (): PillViewState => {
    return deps.pillController.getState();
  });

  ipcMain.handle(
    IPC_CHANNELS.PILL_SET_STATE,
    (_event, status: PillStatus, message?: string): void => {
      deps.pillController.setStatus(status, message);
    }
  );

  ipcMain.on(IPC_CHANNELS.PILL_AUDIO_LEVEL, (_event, level: number) => {
    deps.pillController.updateAudioLevel(level);
  });

  ipcMain.on(IPC_CHANNELS.PILL_SET_INTERACTIVE, (_event, interactive: boolean) => {
    deps.pillController.setInteractive(Boolean(interactive));
  });

  ipcMain.handle(IPC_CHANNELS.PILL_CYCLE_LANGUAGE, (): AppSettings => {
    const current = deps.db.getSettings();
    const nextPatch = getNextQuickLanguage(current);
    return applySettingsUpdate(nextPatch);
  });

  ipcMain.handle(IPC_CHANNELS.PILL_CYCLE_STYLE, (): AppSettings => {
    const current = deps.db.getSettings();
    const nextStyle = getNextWritingStyle(current.writingStyle);
    return applySettingsUpdate({ writingStyle: nextStyle });
  });

  ipcMain.handle(IPC_CHANNELS.PILL_OPEN_MAIN, (): void => {
    deps.showMainWindow();
  });

  ipcMain.handle(IPC_CHANNELS.SAMJHAO_GET_STATE, (): SamjhaoViewState => {
    return deps.samjhaoController.getState();
  });

  ipcMain.handle(IPC_CHANNELS.SAMJHAO_CLOSE, (): void => {
    deps.samjhaoController.close();
  });

  ipcMain.handle(
    IPC_CHANNELS.SAMJHAO_SET_LEVEL,
    async (_event, level: unknown): Promise<void> => {
      if (!isExplainLevel(level)) {
        throw new Error("Invalid Samjhao explanation level.");
      }
      await deps.samjhaoController.setLevel(level);
    }
  );

  ipcMain.handle(IPC_CHANNELS.SAMJHAO_RETRY, async (): Promise<void> => {
    await deps.samjhaoController.retry();
  });

  ipcMain.handle(
    IPC_CHANNELS.SAMJHAO_TEST_EXPLAIN,
    async (_event, text: unknown, level?: unknown): Promise<SamjhaoViewState> => {
      if (typeof text !== "string" || text.length > 50_000) {
        throw new Error("Invalid Samjhao explanation text payload.");
      }
      if (level !== undefined && !isExplainLevel(level)) {
        throw new Error("Invalid Samjhao explanation level.");
      }
      return deps.samjhaoController.explainInAppText(text, level);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.SAMJHAO_FOLLOW_UP_TEXT,
    async (_event, question: unknown): Promise<void> => {
      if (typeof question !== "string") {
        throw new Error("Invalid Samjhao follow-up question.");
      }
      const trimmed = question.trim();
      if (!trimmed || trimmed.length > 1000) {
        throw new Error("Follow-up question must be between 1 and 1000 characters.");
      }
      await deps.samjhaoController.followUp(trimmed);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.SAMJHAO_FOLLOW_UP_VOICE,
    async (_event, wavBytes: unknown, durationMs: unknown): Promise<void> => {
      if (
        !(wavBytes instanceof Uint8Array || ArrayBuffer.isView(wavBytes)) ||
        wavBytes.byteLength === 0 ||
        wavBytes.byteLength > 25 * 1024 * 1024
      ) {
        throw new Error("Invalid Samjhao voice audio payload.");
      }
      if (
        typeof durationMs !== "number" ||
        !Number.isFinite(durationMs) ||
        durationMs < 0 ||
        durationMs > 120_000
      ) {
        throw new Error("Invalid Samjhao voice recording duration.");
      }
      const bytes =
        wavBytes instanceof Uint8Array
          ? wavBytes
          : new Uint8Array(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
      await deps.handleSamjhaoVoiceFollowUp?.(bytes, durationMs);
    }
  );

  ipcMain.on(
    IPC_CHANNELS.SAMJHAO_SET_INTERACTION_PAUSE,
    (_event, paused: unknown) => {
      if (typeof paused !== "boolean") return;
      deps.samjhaoController.setInteractionPause(paused);
    }
  );

  ipcMain.on(
    IPC_CHANNELS.SAMJHAO_SET_CARD_HEIGHT,
    (_event, heightPx: unknown) => {
      if (
        typeof heightPx !== "number" ||
        !Number.isFinite(heightPx) ||
        heightPx < 40 ||
        heightPx > 800
      ) {
        return;
      }
      deps.samjhaoWindow.setContentHeight?.(heightPx);
    }
  );

  ipcMain.on(
    IPC_CHANNELS.SAMJHAO_DRAG_BY,
    (_event, dx: unknown, dy: unknown) => {
      if (
        typeof dx !== "number" ||
        typeof dy !== "number" ||
        !Number.isFinite(dx) ||
        !Number.isFinite(dy) ||
        Math.abs(dx) > 1000 ||
        Math.abs(dy) > 1000
      ) {
        return;
      }
      deps.samjhaoWindow.moveBy?.(dx, dy);
    }
  );

  ipcMain.handle(IPC_CHANNELS.MEETING_GET_STATE, (): MeetingViewState => {
    return deps.meetingController.getState();
  });

  ipcMain.handle(
    IPC_CHANNELS.MEETING_START,
    (_event, mode?: unknown): MeetingViewState => {
      if (mode !== undefined && !isMeetingMode(mode)) {
        throw new Error("Invalid Meeting mode.");
      }
      const next = deps.meetingController.start(mode);
      sendMeetingCommand(deps.getMainWindow(), {
        action: "start",
        mode: next.mode,
        loopbackMode: next.loopbackMode,
      });
      return next;
    }
  );

  ipcMain.handle(IPC_CHANNELS.MEETING_PAUSE, (): MeetingViewState => {
    sendMeetingCommand(deps.getMainWindow(), { action: "pause" });
    return deps.meetingController.pause();
  });

  ipcMain.handle(IPC_CHANNELS.MEETING_RESUME, (): MeetingViewState => {
    sendMeetingCommand(deps.getMainWindow(), { action: "resume" });
    return deps.meetingController.resume();
  });

  ipcMain.handle(IPC_CHANNELS.MEETING_STOP, async (): Promise<MeetingViewState> => {
    sendMeetingCommand(deps.getMainWindow(), { action: "stop" });
    return deps.meetingController.stopAndSummarize();
  });

  ipcMain.handle(IPC_CHANNELS.MEETING_DISCARD, (): MeetingViewState => {
    sendMeetingCommand(deps.getMainWindow(), { action: "stop" });
    return deps.meetingController.discard();
  });

  ipcMain.on(
    IPC_CHANNELS.MEETING_PUSH_AUDIO,
    (_event, track: unknown, rawBytes: unknown) => {
      if (!isTrackRole(track)) return;
      if (
        !(rawBytes instanceof Uint8Array || ArrayBuffer.isView(rawBytes)) ||
        rawBytes.byteLength === 0 ||
        rawBytes.byteLength > 2 * 1024 * 1024
      ) {
        return;
      }
      const bytes =
        rawBytes instanceof Uint8Array
          ? rawBytes
          : new Uint8Array(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
      deps.meetingController.pushInt16Audio(track, bytes);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_TOGGLE_IMPORTANT,
    (_event, segmentId?: unknown): MeetingViewState => {
      if (segmentId !== undefined && typeof segmentId !== "string") {
        throw new Error("Invalid segment identifier.");
      }
      return deps.meetingController.toggleImportant(segmentId);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_RENAME_SPEAKER,
    (_event, speakerId: unknown, name: unknown): MeetingViewState => {
      if (typeof speakerId !== "string" || typeof name !== "string") {
        throw new Error("Invalid speaker rename arguments.");
      }
      const trimmed = name.trim();
      if (!speakerId.trim() || !trimmed || trimmed.length > 60) {
        throw new Error("Speaker name must be between 1 and 60 characters.");
      }
      return deps.meetingController.renameSpeaker(speakerId, trimmed);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_SET_OUTPUT_LANGUAGE,
    (_event, outputLanguage: unknown, outputScript: unknown): MeetingViewState => {
      if (
        typeof outputLanguage !== "string" ||
        !outputLanguage.trim() ||
        (outputScript !== "native" && outputScript !== "roman")
      ) {
        throw new Error("Invalid meeting output language or script.");
      }
      const cleanedLang = outputLanguage.trim().toLowerCase();
      const updated = applySettingsUpdate({
        meetingOutputLanguage: cleanedLang,
        meetingOutputScript: outputScript,
      });
      const resolved = resolveEffectiveMeetingOutput(updated);
      return deps.meetingController.updateOutputTarget(
        resolved.outputLanguage,
        resolved.outputScript
      );
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_SET_VOICE_CONTROLS,
    (_event, controls: unknown): MeetingViewState => {
      if (!controls || typeof controls !== "object" || Array.isArray(controls)) {
        throw new Error("Invalid voice controls payload.");
      }
      const c = controls as Record<string, unknown>;
      const muted = typeof c["muted"] === "boolean" ? c["muted"] : undefined;
      const volume =
        typeof c["volume"] === "number" && Number.isFinite(c["volume"])
          ? c["volume"]
          : undefined;
      return deps.meetingController.setVoiceControls({ muted, volume });
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_SET_CLONING_CONSENT,
    (_event, accepted: unknown): MeetingViewState => {
      if (typeof accepted !== "boolean") {
        throw new Error("Invalid cloning consent payload.");
      }
      return deps.meetingController.setCloningConsent(accepted);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_ENROLL_VOICE,
    async (
      _event,
      wavBytes: unknown,
      name: unknown,
      language?: unknown
    ): Promise<VoiceEnrollmentResult> => {
      if (
        !(wavBytes instanceof Uint8Array || ArrayBuffer.isView(wavBytes)) ||
        wavBytes.byteLength < 1600 ||
        wavBytes.byteLength > 25 * 1024 * 1024
      ) {
        return {
          ok: false,
          error: "Record at least 8–10 seconds of clear speech first.",
        };
      }
      const safeName =
        typeof name === "string" && name.trim()
          ? name.trim().slice(0, 60)
          : "My Voice";
      const safeLang =
        typeof language === "string" && language.trim()
          ? language.trim().toLowerCase()
          : "en";
      const sarvamKey = deps.secrets.getDecryptedKey("sarvam");
      if (!sarvamKey) {
        return {
          ok: false,
          error: "Add your Sarvam API key in Settings first.",
        };
      }
      try {
        const bytes =
          wavBytes instanceof Uint8Array
            ? wavBytes
            : new Uint8Array(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
        const created = await createSarvamClonedVoice({
          apiKey: sarvamKey,
          wavBytes: bytes,
          name: safeName,
          language: safeLang,
        });
        applySettingsUpdate({
          myVoiceId: created.voiceId,
          myVoiceName: created.name,
        });
        return {
          ok: true,
          voiceId: created.voiceId,
          name: created.name,
        };
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : "Could not enroll cloned voice.",
        };
      }
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_CLEAR_VOICE,
    (): AppSettings => {
      return applySettingsUpdate({
        myVoiceId: undefined,
        myVoiceName: undefined,
      });
    }
  );

  ipcMain.on(
    IPC_CHANNELS.MEETING_NOTIFY_CATCHING_UP,
    (_event, droppedCount: unknown) => {
      if (typeof droppedCount !== "number" || !Number.isFinite(droppedCount) || droppedCount <= 0) {
        return;
      }
      deps.meetingController.reportCatchingUp(Math.floor(droppedCount));
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_SAVE_RECORD,
    (): SavedMeetingRecord | undefined => {
      const record = deps.meetingController.buildRecordForSave();
      if (!record) return undefined;
      const saved = deps.db.saveMeetingRecord(record);
      deps.meetingController.markSavedRecordId(saved.id);
      return saved;
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_LIST_SAVED,
    (_event, limit?: unknown): SavedMeetingRecord[] => {
      if (
        limit !== undefined &&
        (typeof limit !== "number" || !Number.isFinite(limit) || limit <= 0)
      ) {
        throw new Error("Invalid saved meetings limit.");
      }
      return deps.db.listSavedMeetings(limit);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_DELETE_SAVED,
    (_event, id: unknown): void => {
      if (typeof id !== "string" || !id.trim()) {
        throw new Error("Invalid saved meeting id.");
      }
      deps.db.deleteSavedMeeting(id);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_EXPORT_MARKDOWN,
    async (): Promise<MeetingExportResult> => {
      try {
        const md = deps.meetingController.exportMarkdown();
        const picker = await dialog.showSaveDialog(deps.getMainWindow(), {
          title: "Export Meeting Notes (Markdown)",
          defaultPath: "vaani-meeting-notes.md",
          filters: [{ name: "Markdown", extensions: ["md"] }],
        });
        if (picker.canceled || !picker.filePath) return { canceled: true };
        await writeFile(picker.filePath, md, "utf8");
        return { canceled: false, filePath: picker.filePath };
      } catch (error) {
        return {
          canceled: false,
          error:
            error instanceof Error ? error.message : "Could not export Markdown file.",
        };
      }
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.MEETING_EXPORT_PDF,
    async (): Promise<MeetingExportResult> => {
      let pdfWin: BrowserWindow | null = null;
      try {
        const state = deps.meetingController.getState();
        const picker = await dialog.showSaveDialog(deps.getMainWindow(), {
          title: "Export Meeting Notes (PDF)",
          defaultPath: "vaani-meeting-notes.pdf",
          filters: [{ name: "PDF Document", extensions: ["pdf"] }],
        });
        if (picker.canceled || !picker.filePath) return { canceled: true };

        const html = buildPrintableMeetingHtml(state);
        pdfWin = new ElectronBrowserWindow({
          width: 820,
          height: 1120,
          show: false,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        });
        await pdfWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
        const pdfBytes = await pdfWin.webContents.printToPDF({
          printBackground: true,
          pageSize: "A4",
        });
        await writeFile(picker.filePath, pdfBytes);
        return { canceled: false, filePath: picker.filePath };
      } catch (error) {
        return {
          canceled: false,
          error: error instanceof Error ? error.message : "Could not export PDF file.",
        };
      } finally {
        if (pdfWin && !pdfWin.isDestroyed()) {
          pdfWin.close();
        }
      }
    }
  );

  ipcMain.on(
    IPC_CHANNELS.MEETING_SET_OVERLAY_COLLAPSED,
    (_event, collapsed: unknown) => {
      if (typeof collapsed !== "boolean") return;
      deps.meetingController.setCollapsed(collapsed);
    }
  );

  ipcMain.on(
    IPC_CHANNELS.MEETING_DRAG_OVERLAY_BY,
    (_event, dx: unknown, dy: unknown) => {
      if (
        typeof dx !== "number" ||
        typeof dy !== "number" ||
        !Number.isFinite(dx) ||
        !Number.isFinite(dy) ||
        Math.abs(dx) > 1000 ||
        Math.abs(dy) > 1000
      ) {
        return;
      }
      deps.meetingOverlayWindow.moveBy?.(dx, dy);
    }
  );

  ipcMain.on(
    IPC_CHANNELS.MEETING_SET_OVERLAY_HEIGHT,
    (_event, heightPx: unknown) => {
      if (
        typeof heightPx !== "number" ||
        !Number.isFinite(heightPx) ||
        heightPx < 36 ||
        heightPx > 600
      ) {
        return;
      }
      deps.meetingOverlayWindow.setContentHeight?.(heightPx);
    }
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildPrintableMeetingHtml(state: MeetingViewState): string {
  const summary = state.summary;
  const rows = state.segments
    .map((seg) => {
      const star = seg.markedImportant ? " ★" : "";
      const translated =
        seg.translatedText && seg.translatedText !== seg.originalText
          ? `<div style="margin-top:4px;color:#1e293b;font-size:13px;">${escapeHtml(seg.translatedText)}</div>`
          : "";
      return `<div style="padding:10px 0;border-bottom:1px solid #e2e8f0;">
        <div style="font-size:12px;color:#475569;"><strong>${escapeHtml(seg.speakerLabel)}</strong> · ${escapeHtml(seg.detectedLanguage)}${star}</div>
        <div style="margin-top:4px;font-size:13px;color:#0f172a;">${escapeHtml(seg.originalText)}</div>
        ${translated}
      </div>`;
    })
    .join("");

  const listBlock = (heading: string, items: string[]): string =>
    items.length === 0
      ? ""
      : `<h3 style="margin:14px 0 6px;font-size:14px;">${escapeHtml(heading)}</h3><ul style="margin:0;padding-left:18px;font-size:13px;">${items
          .map((item) => `<li style="margin:3px 0;">${escapeHtml(item)}</li>`)
          .join("")}</ul>`;

  const actionHtml =
    summary && summary.actionItems.length > 0
      ? listBlock(
          "Action Items",
          summary.actionItems.map(
            (a) =>
              `${a.task}${a.owner ? ` (Owner: ${a.owner})` : ""}${a.due ? ` [Due: ${a.due}]` : ""}`
          )
        )
      : "";

  return `<!doctype html><html><body style="font-family:system-ui,Segoe UI,sans-serif;padding:32px;color:#0f172a;line-height:1.5;">
    <h1 style="margin:0 0 8px;font-size:22px;">${escapeHtml(state.title)}</h1>
    ${summary?.shortSummary ? `<p style="font-size:13px;color:#334155;">${escapeHtml(summary.shortSummary)}</p>` : ""}
    ${summary ? listBlock("Highlights", summary.highlights) : ""}
    ${summary ? listBlock("Decisions", summary.decisions) : ""}
    ${actionHtml}
    ${summary ? listBlock("Open Questions", summary.openQuestions) : ""}
    <h2 style="margin:20px 0 8px;font-size:16px;">Transcript</h2>
    ${rows}
  </body></html>`;
}

function readMicPermissionStatus(): MicPermissionStatus {
  if (process.platform === "darwin" || process.platform === "win32") {
    const status = systemPreferences.getMediaAccessStatus("microphone");
    if (status === "granted" || status === "denied" || status === "not-determined") {
      return status;
    }
  }
  return "unknown";
}

export function broadcastSettings(win: BrowserWindow, settings: AppSettings): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.SETTINGS_CHANGED, settings);
  }
}

export function broadcastHotkeyStatus(win: BrowserWindow, status: HotkeyStatus): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.HOTKEY_STATUS_CHANGED, status);
  }
}

export function sendRecordingCommand(win: BrowserWindow, command: RecordingCommand): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.RECORDING_COMMAND, command);
  }
}

export function broadcastHistoryChanged(win: BrowserWindow): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.HISTORY_CHANGED);
  }
}

export function broadcastUndoNotice(
  win: BrowserWindow,
  result: UndoInsertionResult
): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.DICTATE_UNDO_NOTICE, result);
  }
}

export function broadcastSamjhaoState(
  win: BrowserWindow,
  state: SamjhaoViewState
): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.SAMJHAO_STATE_CHANGED, state);
  }
}

export function broadcastSamjhaoChunk(
  win: BrowserWindow,
  chunk: SamjhaoStreamChunkEvent
): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.SAMJHAO_CHUNK, chunk);
  }
}

export function broadcastMeetingState(
  win: BrowserWindow,
  state: MeetingViewState
): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.MEETING_STATE_CHANGED, state);
  }
}

export function sendMeetingCommand(
  win: BrowserWindow,
  command: MeetingCommand
): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.MEETING_COMMAND, command);
  }
}

export function broadcastMeetingPlayAudio(
  win: BrowserWindow,
  payload: MeetingPlayAudioEvent
): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.MEETING_PLAY_AUDIO, payload);
  }
}

export function broadcastAutocorrectStats(
  win: BrowserWindow,
  stats: AutocorrectStats
): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.AUTOCORRECT_STATS_CHANGED, stats);
  }
}
