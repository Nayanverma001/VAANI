import { useCallback, useEffect, useRef, useState } from "react";
import { MicrophoneRecorder } from "../audio/mic-recorder.js";
import { classifyMicrophoneError } from "../audio/retry-queue.js";

export interface SamjhaoVoiceFollowUpState {
  recording: boolean;
  transcribing: boolean;
  audioLevel: number;
  voiceError: string;
  toggleVoiceFollowUp: () => Promise<void>;
  cancelVoiceFollowUp: () => void;
}

/**
 * Shared microphone capture hook for spoken Samjhao follow-up questions across both
 * the floating non-focusing SamjhaoCard and the in-app SamjhaoView workspace.
 */
export function useSamjhaoVoiceFollowUp(active: boolean): SamjhaoVoiceFollowUpState {
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceError, setVoiceError] = useState("");

  useEffect(() => {
    if (!voiceError) return;
    const timer = window.setTimeout(() => setVoiceError(""), 3200);
    return () => window.clearTimeout(timer);
  }, [voiceError]);

  const cleanupRecorder = useCallback(() => {
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec) {
      void rec.dispose();
    }
    setRecording(false);
    setAudioLevel(0);
    window.flowApi.setSamjhaoInteractionPause(false);
  }, []);

  useEffect(() => {
    if (!active && recording) {
      cleanupRecorder();
    }
  }, [active, recording, cleanupRecorder]);

  useEffect(() => cleanupRecorder, [cleanupRecorder]);

  const toggleVoiceFollowUp = useCallback(async () => {
    if (transcribing) return;

    if (recording && recorderRef.current) {
      setRecording(false);
      setAudioLevel(0);
      setTranscribing(true);
      try {
        const clip = await recorderRef.current.stop();
        recorderRef.current = null;
        if (!clip.accepted || !clip.wavBytes) {
          setVoiceError(
            clip.reason === "silent"
              ? "Awaz bahut kam thi — dubara bolo."
              : "Kam se kam 1 second bolo."
          );
          return;
        }
        await window.flowApi.followUpSamjhaoVoice(clip.wavBytes, clip.durationMs);
      } catch (error) {
        setVoiceError(
          error instanceof Error
            ? error.message
            : "Could not understand voice follow-up."
        );
      } finally {
        setTranscribing(false);
        window.flowApi.setSamjhaoInteractionPause(false);
      }
      return;
    }

    setVoiceError("");
    const rec = new MicrophoneRecorder();
    recorderRef.current = rec;
    try {
      const settings = await window.flowApi.getSettings();
      window.flowApi.setSamjhaoInteractionPause(true);
      await rec.start(settings.micDeviceId || "default", (level) => {
        setAudioLevel(level);
      });
      setRecording(true);
    } catch (error) {
      recorderRef.current = null;
      await rec.dispose();
      setRecording(false);
      window.flowApi.setSamjhaoInteractionPause(false);
      setVoiceError(classifyMicrophoneError(error));
    }
  }, [recording, transcribing]);

  return {
    recording,
    transcribing,
    audioLevel,
    voiceError,
    toggleVoiceFollowUp,
    cancelVoiceFollowUp: cleanupRecorder,
  };
}
