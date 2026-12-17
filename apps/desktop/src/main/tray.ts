import { deflateSync } from "node:zlib";
import electron, { type Menu as MenuType, type MenuItemConstructorOptions } from "electron";

const { Menu, Tray, nativeImage } = electron;
import {
  BRAND_NAME,
  APP_VERSION,
  SAME_AS_SPOKEN_CODE,
  findLanguageByCode,
  type AppSettings,
  type WritingStyle,
} from "@flow/core";

export interface TrayController {
  refresh(settings: AppSettings, meetingActive?: boolean): void;
  destroy(): void;
}

interface TrayCallbacks {
  getSettings(): AppSettings;
  onUpdateSettings(patch: Partial<AppSettings>): void;
  onUndoLast(): void;
  onToggleMeeting?(): void;
  onOpenWindow(): void;
  onQuit(): void;
}

/**
 * Generates a crisp 32x32 RGBA PNG icon in memory using Node's built-in zlib
 * so the tray icon renders identically across Windows and macOS without external binary assets.
 */
function createTrayPngBuffer(): Buffer {
  const size = 32;
  const raw = Buffer.alloc((size * 4 + 1) * size);

  const setPixel = (x: number, y: number, r: number, g: number, b: number, a: number): void => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const rowStart = y * (size * 4 + 1);
    const offset = rowStart + 1 + x * 4;
    raw[offset] = r;
    raw[offset + 1] = g;
    raw[offset + 2] = b;
    raw[offset + 3] = a;
  };

  // Draw a Deep Carbon (#0D0D11) rounded tile with subtle border and Signal Crimson Shiro-Wave bars
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // PNG filter type 0
    for (let x = 0; x < size; x++) {
      const margin = 2;
      const radius = 7;
      const inBounds = x >= margin && x < size - margin && y >= margin && y < size - margin;
      if (!inBounds) continue;

      const dx = Math.max(margin + radius - x, 0, x - (size - margin - 1 - radius));
      const dy = Math.max(margin + radius - y, 0, y - (size - margin - 1 - radius));
      const distSq = dx * dx + dy * dy;
      if (distSq <= radius * radius) {
        const isRim =
          x === margin ||
          x === size - margin - 1 ||
          y === margin ||
          y === size - margin - 1 ||
          distSq > (radius - 1) * (radius - 1);
        if (isRim) {
          setPixel(x, y, 56, 56, 66, 255);
        } else {
          setPixel(x, y, 13, 13, 17, 255);
        }
      }
    }
  }

  // Crisp White shirorekha top bar (#F4F4F5)
  for (let y = 7; y <= 9; y++) {
    for (let x = 7; x <= 24; x++) {
      setPixel(x, y, 244, 244, 245, 255);
    }
  }

  // Three crisp Signal Crimson soundwave stems anchored under the shirorekha (#F43F5E)
  const drawStem = (cx: number, bottomY: number): void => {
    for (let y = 11; y <= bottomY; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        setPixel(x, y, 244, 63, 94, 255);
      }
    }
  };

  drawStem(10, 19);
  drawStem(16, 24);
  drawStem(22, 17);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA color type

  const idat = deflateSync(raw);

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", idat),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBytes = Buffer.from(type, "ascii");
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([length, typeBytes, data, crcBuffer]);
}

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function formatLanguageLabel(settings: AppSettings): string {
  if (settings.outputLanguage === SAME_AS_SPOKEN_CODE) {
    return settings.outputScript === "roman" ? "Same as spoken (Roman)" : "Same as spoken";
  }
  const lang = findLanguageByCode(settings.outputLanguage);
  const name = lang?.name ?? settings.outputLanguage.toUpperCase();
  if (settings.outputLanguage === "hi" && settings.outputScript === "roman") {
    return "Hinglish (Roman Hindi)";
  }
  return settings.outputScript === "roman" && lang?.supportsRomanScript
    ? `${name} (Roman)`
    : name;
}

export function createTrayController(callbacks: TrayCallbacks): TrayController {
  const icon = nativeImage.createFromBuffer(createTrayPngBuffer()).resize({
    width: 16,
    height: 16,
  });

  const tray = new Tray(icon);

  const buildMenu = (settings: AppSettings, meetingActive: boolean): MenuType => {
    const quickLanguages: Array<{
      label: string;
      outputLanguage: string;
      outputScript: "native" | "roman";
    }> = [
      { label: "English", outputLanguage: "en", outputScript: "native" },
      { label: "Hindi (Devanagari)", outputLanguage: "hi", outputScript: "native" },
      { label: "Hinglish (Roman Hindi)", outputLanguage: "hi", outputScript: "roman" },
      { label: "Tamil", outputLanguage: "ta", outputScript: "native" },
      { label: "Marathi", outputLanguage: "mr", outputScript: "native" },
      { label: "Same as Spoken", outputLanguage: SAME_AS_SPOKEN_CODE, outputScript: "native" },
    ];

    const styles: Array<{ label: string; value: WritingStyle }> = [
      { label: "Casual", value: "casual" },
      { label: "Formal", value: "formal" },
      { label: "Professional", value: "professional" },
      { label: "Exact words", value: "exact" },
    ];

    const languageSubmenu: MenuItemConstructorOptions[] = quickLanguages.map((item) => ({
      label: item.label,
      type: "radio",
      checked:
        settings.outputLanguage === item.outputLanguage &&
        settings.outputScript === item.outputScript,
      click: () => {
        callbacks.onUpdateSettings({
          outputLanguage: item.outputLanguage,
          outputScript: item.outputScript,
        });
      },
    }));

    const styleSubmenu: MenuItemConstructorOptions[] = styles.map((style) => ({
      label: style.label,
      type: "radio",
      checked: settings.writingStyle === style.value,
      click: () => {
        callbacks.onUpdateSettings({ writingStyle: style.value });
      },
    }));

    return Menu.buildFromTemplate([
      {
        label: meetingActive
          ? `${BRAND_NAME} v${APP_VERSION} — Recording / Interpreting`
          : `${BRAND_NAME} v${APP_VERSION} — Ready`,
        enabled: false,
      },
      { label: `Output: ${formatLanguageLabel(settings)}`, enabled: false },
      { type: "separator" },
      {
        label: `Open ${BRAND_NAME}`,
        click: () => callbacks.onOpenWindow(),
      },
      ...(callbacks.onToggleMeeting
        ? [
            {
              label: meetingActive ? "Stop Meeting Mode" : "Start Meeting Mode",
              click: () => callbacks.onToggleMeeting?.(),
            },
          ]
        : []),
      {
        label: "Output Language",
        submenu: languageSubmenu,
      },
      {
        label: "Writing Style",
        submenu: styleSubmenu,
      },
      {
        label: "Undo Last Dictation",
        click: () => callbacks.onUndoLast(),
      },
      ...(process.platform === "win32" || process.platform === "darwin"
        ? [
            {
              label: "Launch at Login",
              type: "checkbox" as const,
              checked: settings.launchAtLogin,
              click: (menuItem: Electron.MenuItem) => {
                callbacks.onUpdateSettings({ launchAtLogin: menuItem.checked });
              },
            },
          ]
        : []),
      { type: "separator" },
      {
        label: `Quit ${BRAND_NAME}`,
        click: () => callbacks.onQuit(),
      },
    ]);
  };

  const refresh = (settings: AppSettings, meetingActive = false): void => {
    tray.setToolTip(
      meetingActive
        ? `${BRAND_NAME} — Recording / Interpreting Meeting`
        : `${BRAND_NAME} — ${formatLanguageLabel(settings)} • ${settings.writingStyle}`
    );
    tray.setContextMenu(buildMenu(settings, meetingActive));
  };

  tray.on("click", () => {
    callbacks.onOpenWindow();
  });

  refresh(callbacks.getSettings());

  return {
    refresh,
    destroy: () => tray.destroy(),
  };
}
