import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { CaptionTrack } from "../components/CaptionTrack";
import { FloatingPill } from "../components/FloatingPill";
import { KeyCap } from "../components/KeyCap";
import { KineticText } from "../components/KineticText";
import { LayoutMode, StageFrame } from "../components/StageFrame";
import { VaaniOrb } from "../components/VaaniOrb";

export type Scene2HotkeyOrbProps = {
  layout: LayoutMode;
};

/**
 * Scene 2 (2.8s - 6.2s · 102 frames): Push-to-talk mechanism.
 * Orb wakes as tactile Right Alt keycap presses down, launching the floating acoustic capsule.
 */
export const Scene2HotkeyOrb: React.FC<Scene2HotkeyOrbProps> = ({ layout }) => {
  const frame = useCurrentFrame();
  const isWide = layout === "wide";
  const pressFrame = 28;
  const isListening = frame >= pressFrame + 2;

  const extraRipple = interpolate(frame, [pressFrame, pressFrame + 28], [1, 1.42], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  if (isWide) {
    return (
      <StageFrame layout={layout} durationInFrames={102}>
        <div
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 80,
          }}
        >
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 40 }}>
            <KineticText
              lines={["Hold a key.", "Just speak."]}
              startFrame={4}
              fontSize={88}
              accentWord="speak."
              textAlign="left"
            />
            <KeyCap
              label="Right Alt"
              caption="Hold in any app"
              enterFrame={10}
              pressFrame={pressFrame}
              releaseFrame={96}
              width={320}
              height={102}
            />
            <CaptionTrack
              accent="Global Hotkey"
              text="Right Alt · F8–F10 · Right Ctrl · Caps Lock"
              enterFrame={18}
            />
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 52 }}>
            <VaaniOrb
              size={250}
              enterFrame={4}
              active={isListening}
              showMark={false}
              energy={isListening ? extraRipple : 0.72}
            />
            <FloatingPill
              enterFrame={pressFrame + 6}
              listening={isListening}
              speechStartFrame={pressFrame + 4}
              languageLabel="Hinglish"
              toneLabel="Casual"
              scale={1.06}
            />
          </div>
        </div>
      </StageFrame>
    );
  }

  return (
    <StageFrame layout={layout} durationInFrames={102}>
      <div style={{ marginBottom: 56 }}>
        <VaaniOrb
          size={196}
          enterFrame={4}
          active={isListening}
          showMark={false}
          energy={isListening ? extraRipple : 0.72}
        />
      </div>

      <KineticText
        lines={["Hold a key.", "Just speak."]}
        startFrame={6}
        fontSize={86}
        accentWord="speak."
      />

      <div style={{ marginTop: 52 }}>
        <KeyCap
          label="Right Alt"
          caption="Hold in any app"
          enterFrame={12}
          pressFrame={pressFrame}
          releaseFrame={96}
          width={300}
          height={98}
        />
      </div>

      <div style={{ marginTop: 44 }}>
        <FloatingPill
          enterFrame={pressFrame + 6}
          listening={isListening}
          speechStartFrame={pressFrame + 4}
          languageLabel="Hinglish"
          toneLabel="Casual"
        />
      </div>

      <div style={{ marginTop: 32 }}>
        <CaptionTrack
          accent="Global Hotkey"
          text="Works across WhatsApp, Gmail & VS Code"
          enterFrame={22}
        />
      </div>
    </StageFrame>
  );
};
