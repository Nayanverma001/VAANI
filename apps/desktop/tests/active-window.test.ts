import { describe, expect, it } from "vitest";
import {
  ActiveWindowService,
  normalizeRawWindowProbe,
} from "../src/main/active-window.js";

describe("active window detection & normalization", () => {
  it("normalizes Win32 executable paths and UWP ApplicationFrameHost titles", () => {
    const vscode = normalizeRawWindowProbe(
      {
        pid: 4120,
        windowTitle: "index.ts - flow - Visual Studio Code",
        processPath: "C:\\Users\\Demo\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe",
      },
      9999
    );

    expect(vscode.isSelf).toBe(false);
    expect(vscode.info).toEqual({
      appName: "Code",
      windowTitle: "index.ts - flow - Visual Studio Code",
      processPath: "C:\\Users\\Demo\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe",
    });

    const uwpNotepad = normalizeRawWindowProbe(
      {
        pid: 5110,
        windowTitle: "meeting-notes.txt - Notepad",
        processPath: "C:\\Windows\\System32\\ApplicationFrameHost.exe",
      },
      9999
    );

    expect(uwpNotepad.info?.appName).toBe("Notepad");
  });

  it("remembers the last external window when Flow itself takes focus", async () => {
    let step = 0;
    const service = new ActiveWindowService({
      selfPid: 777,
      probeFn: async () => {
        step += 1;
        if (step === 1) {
          return {
            pid: 300,
            windowTitle: "WhatsApp — Google Chrome",
            processPath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          };
        }
        return {
          pid: 777,
          windowTitle: "Flow — Voice Dictation",
          processPath: "C:\\flow\\electron.exe",
        };
      },
    });

    const external = await service.capture();
    expect(external?.appName).toBe("chrome");
    expect(external?.windowTitle).toBe("WhatsApp — Google Chrome");

    // When Flow is focused, preferExternal returns WhatsApp/Chrome instead of Flow itself
    const fallback = await service.capture({ preferExternal: true });
    expect(fallback?.windowTitle).toBe("WhatsApp — Google Chrome");

    // Without preferExternal, returns Flow itself without overwriting lastExternalWindow
    const selfWindow = await service.capture({ preferExternal: false });
    expect(selfWindow?.appName).toBe("electron");
    expect(service.getLastExternalWindow()?.windowTitle).toBe("WhatsApp — Google Chrome");
  });
});
