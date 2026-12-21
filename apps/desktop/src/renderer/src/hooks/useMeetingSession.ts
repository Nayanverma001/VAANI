import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type MeetingMode,
  type SavedMeetingRecord,
} from "@flow/core";
import type { MeetingViewState } from "../../../shared/ipc.js";
import { MeetingAudioCapture } from "../audio/meeting-capture.js";
import { MeetingSpeechPlayer } from "../audio/meeting-playback.js";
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
  loopbackMode: "renderer-display-media",
  voiceMuted: false,
  voiceVolume: 0.9,
  cloningConsentAccepted: false,
  cloningActiveCount: 0,
  cloningProgressPct: 0,
  twoWayEnabled: false,
  peerLanguage: "en",
  catchingUpCount: 0,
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
  setVoiceControls: (controls: { muted?: boolean; volume?: number }) => Promise<void>;
  setCloningConsent: (accepted: boolean) => Promise<void>;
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
  const playerRef = useRef<MeetingSpeechPlayer | null>(null);
  const outgoingPlayerRef = useRef<MeetingSpeechPlayer | null>(null);
  const loopbackModeRef = useRef<"native-pid-excluded" | "renderer-display-media">(
    "renderer-display-media"
  );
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

  const beginCapture = useCallback(async (skipLoopback = false) => {
    setCaptureWarning("");
    setCaptureError("");

    if (!captureRef.current) {
      captureRef.current = new MeetingAudioCapture();
    }

    try {
      await captureRef.current.start({
        micDeviceId: settingsRef.current.micDeviceId || "default",
        skipLoopback,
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
    playerRef.current?.stopAll();
    outgoingPlayerRef.current?.stopAll();
    if (captureRef.current) {
      await captureRef.current.stop();
    }
  }, []);

  useEffect(() => {
    playerRef.current?.setOutputDevice(settings.meetingOutputDeviceId || "default");
  }, [settings.meetingOutputDeviceId]);

  useEffect(() => {
    const outDev = settings.meetingOutgoingDeviceId;
    const localDev = settings.meetingOutputDeviceId || "default";
    if (outDev && outDev !== "none" && outDev !== "default" && outDev !== localDev) {
      outgoingPlayerRef.current?.setOutputDevice(outDev);
    }
  }, [settings.meetingOutgoingDeviceId, settings.meetingOutputDeviceId]);

  useEffect(() => {
    let active = true;

    const player = new MeetingSpeechPlayer({
      onPlayingChange: (playing) => {
        if (loopbackModeRef.current === "renderer-display-media") {
          captureRef.current?.setSuppressOthers(playing);
        }
      },
      onCatchingUp: (droppedCount) => {
        window.flowApi.reportMeetingCatchingUp(droppedCount);
      },
    });
    player.setOutputDevice(settingsRef.current.meetingOutputDeviceId || "default");
    playerRef.current = player;

    const outgoingPlayer = new MeetingSpeechPlayer();
    const initialOutDev = settingsRef.current.meetingOutgoingDeviceId;
    const initialLocalDev = settingsRef.current.meetingOutputDeviceId || "default";
    if (
      initialOutDev &&
      initialOutDev !== "none" &&
      initialOutDev !== "default" &&
      initialOutDev !== initialLocalDev
    ) {
      outgoingPlayer.setOutputDevice(initialOutDev);
    }
    outgoingPlayerRef.current = outgoingPlayer;

    void window.flowApi.getMeetingState().then((initial) => {
      if (active) {
        setState(initial);
        loopbackModeRef.current = initial.loopbackMode;
        player.setVolume(initial.voiceVolume);
        player.setMuted(initial.voiceMuted);
      }
    });
    void refreshSavedMeetings();

    const unsubState = window.flowApi.onMeetingStateChanged((next) => {
      setState(next);
      loopbackModeRef.current = next.loopbackMode;
      player.setVolume(next.voiceVolume);
      player.setMuted(next.voiceMuted);
      if (next.status === "paused") {
        captureRef.current?.setPaused(true);
        player.stopAll();
        outgoingPlayer.stopAll();
      } else if (next.status === "live") {
        captureRef.current?.setPaused(false);
      } else if (next.status === "idle" || next.status === "summarizing" || next.status === "summary") {
        void stopCapture();
      }
    });

    const unsubPlay = window.flowApi.onMeetingPlayAudio((event) => {
      if (event.target === "outgoing") {
        const outDev = settingsRef.current.meetingOutgoingDeviceId;
        const localDev = settingsRef.current.meetingOutputDeviceId || "default";
        // Hard isolation guard: never route outgoing translated voice onto user's headphones or default mix
        if (
          outDev &&
          outDev !== "none" &&
          outDev !== "default" &&
          outDev !== localDev
        ) {
          outgoingPlayer.setOutputDevice(outDev);
          outgoingPlayer.enqueue(event);
        } else {
          event.audioBytes.fill(0);
        }
        return;
      }
      player.enqueue(event);
    });

    const unsubCmd = window.flowApi.onMeetingCommand((cmd) => {
      if (cmd.action === "start") {
        const useNative = cmd.loopbackMode === "native-pid-excluded";
        void beginCapture(useNative);
      } else if (cmd.action === "pause") {
        captureRef.current?.setPaused(true);
        player.stopAll();
        outgoingPlayer.stopAll();
      } else if (cmd.action === "resume") {
        captureRef.current?.setPaused(false);
      } else if (cmd.action === "stop") {
        void stopCapture();
      }
    });

    return () => {
      active = false;
      unsubState();
      unsubPlay();
      unsubCmd();
      player.dispose();
      outgoingPlayer.dispose();
      playerRef.current = null;
      outgoingPlayerRef.current = null;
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

  const setVoiceControls = useCallback(
    async (controls: { muted?: boolean; volume?: number }) => {
      await window.flowApi.setMeetingVoiceControls(controls);
    },
    []
  );

  const setCloningConsent = useCallback(async (accepted: boolean) => {
    await window.flowApi.setMeetingCloningConsent(accepted);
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
    setVoiceControls,
    setCloningConsent,
    saveNotes,
    deleteSavedNote,
    refreshSavedMeetings,
  };
}
