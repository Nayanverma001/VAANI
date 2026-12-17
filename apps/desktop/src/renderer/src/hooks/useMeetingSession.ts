import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type MeetingMode,
  type SavedMeetingRecord,
} from "@flow/core";
import type { MeetingViewState } from "../../../shared/ipc.js";
import { MeetingAudioCapture } from "../audio/meeting-capture.js";
import { classifyMicrophoneError } from "../audio/retry-queue.js";

const INITIAL_MEETING_STATE: MeetingViewState = {
  sessionId: "meeting-0",
  title: "Untitled Meeting",
  status: "idle",
  mode: DEFAULT_APP_SETTINGS.meetingMode,
  outputLanguage: "en",
  outputScript: "native",
  speakers: [],
  segments: [],
  avgDelayMs: 0,
  collapsed: false,
  theme: DEFAULT_APP_SETTINGS.theme,
  fontStyle: DEFAULT_APP_SETTINGS.fontStyle,
  accentColor: DEFAULT_APP_SETTINGS.accentColor,
  lowPowerVisuals: DEFAULT_APP_SETTINGS.lowPowerVisuals,
};

export interface MeetingSessionHandle {
  state: MeetingViewState;
  savedMeetings: SavedMeetingRecord[];
  captureWarning: string;
  captureError: string;
  startMeeting: (mode?: MeetingMode) => Promise<void>;
  pauseMeeting: () => Promise<void>;
  resumeMeeting: () => Promise<void>;
  stopMeeting: () => Promise<void>;
  discardMeeting: () => Promise<void>;
  toggleImportant: (segmentId?: string) => Promise<void>;
  renameSpeaker: (speakerId: string, name: string) => Promise<void>;
  saveNotes: () => Promise<SavedMeetingRecord | undefined>;
  deleteSavedNote: (id: string) => Promise<void>;
  refreshSavedMeetings: () => Promise<void>;
}

/**
 * Top-level App hook owning live dual-track audio capture cleanly so tab navigation
 * across Studio / Samjhao / Meeting never interrupts an active meeting.
 */
export function useMeetingSession(settings: AppSettings): MeetingSessionHandle {
  const [state, setState] = useState<MeetingViewState>(INITIAL_MEETING_STATE);
  const [savedMeetings, setSavedMeetings] = useState<SavedMeetingRecord[]>([]);
  const [captureWarning, setCaptureWarning] = useState("");
  const [captureError, setCaptureError] = useState("");

  const captureRef = useRef<MeetingAudioCapture | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const refreshSavedMeetings = useCallback(async () => {
    try {
      const list = await window.flowApi.listSavedMeetings(50);
      setSavedMeetings(list);
    } catch {
      // Ignore if DB closed cleanly
    }
  }, []);

  const beginCapture = useCallback(async () => {
    setCaptureWarning("");
    setCaptureError("");

    if (!captureRef.current) {
      captureRef.current = new MeetingAudioCapture();
    }

    try {
      await captureRef.current.start({
        micDeviceId: settingsRef.current.micDeviceId || "default",
        onChunk: (track, bytes) => {
          window.flowApi.pushMeetingAudio(track, bytes);
        },
        onLoopbackUnavailable: (reason) => {
          setCaptureWarning(reason);
        },
      });
    } catch (error) {
      setCaptureError(classifyMicrophoneError(error));
      await window.flowApi.discardMeeting();
    }
  }, []);

  const stopCapture = useCallback(async () => {
    if (captureRef.current) {
      await captureRef.current.stop();
    }
  }, []);

  useEffect(() => {
    let active = true;

    void window.flowApi.getMeetingState().then((initial) => {
      if (active) setState(initial);
    });
    void refreshSavedMeetings();

    const unsubState = window.flowApi.onMeetingStateChanged((next) => {
      setState(next);
      if (next.status === "paused") {
        captureRef.current?.setPaused(true);
      } else if (next.status === "live") {
        captureRef.current?.setPaused(false);
      } else if (next.status === "idle" || next.status === "summarizing" || next.status === "summary") {
        void stopCapture();
      }
    });

    const unsubCmd = window.flowApi.onMeetingCommand((cmd) => {
      if (cmd.action === "start") {
        void beginCapture();
      } else if (cmd.action === "pause") {
        captureRef.current?.setPaused(true);
      } else if (cmd.action === "resume") {
        captureRef.current?.setPaused(false);
      } else if (cmd.action === "stop") {
        void stopCapture();
      }
    });

    return () => {
      active = false;
      unsubState();
      unsubCmd();
      void stopCapture();
    };
  }, [beginCapture, stopCapture, refreshSavedMeetings]);

  const startMeeting = useCallback(
    async (mode?: MeetingMode) => {
      await window.flowApi.startMeeting(mode ?? settingsRef.current.meetingMode);
    },
    []
  );

  const pauseMeeting = useCallback(async () => {
    await window.flowApi.pauseMeeting();
  }, []);

  const resumeMeeting = useCallback(async () => {
    await window.flowApi.resumeMeeting();
  }, []);

  const stopMeeting = useCallback(async () => {
    await stopCapture();
    await window.flowApi.stopMeeting();
  }, [stopCapture]);

  const discardMeeting = useCallback(async () => {
    await stopCapture();
    setCaptureWarning("");
    setCaptureError("");
    await window.flowApi.discardMeeting();
  }, [stopCapture]);

  const toggleImportant = useCallback(async (segmentId?: string) => {
    await window.flowApi.toggleMeetingImportant(segmentId);
  }, []);

  const renameSpeaker = useCallback(async (speakerId: string, name: string) => {
    await window.flowApi.renameMeetingSpeaker(speakerId, name);
  }, []);

  const saveNotes = useCallback(async () => {
    const saved = await window.flowApi.saveMeetingRecord();
    if (saved) {
      await refreshSavedMeetings();
    }
    return saved;
  }, [refreshSavedMeetings]);

  const deleteSavedNote = useCallback(
    async (id: string) => {
      await window.flowApi.deleteSavedMeeting(id);
      await refreshSavedMeetings();
    },
    [refreshSavedMeetings]
  );

  return {
    state,
    savedMeetings,
    captureWarning,
    captureError,
    startMeeting,
    pauseMeeting,
    resumeMeeting,
    stopMeeting,
    discardMeeting,
    toggleImportant,
    renameSpeaker,
    saveNotes,
    deleteSavedNote,
    refreshSavedMeetings,
  };
}
