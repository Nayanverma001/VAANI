import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import koffi from "koffi";
import type { ActiveWindowInfo } from "@flow/core";

const execFileAsync = promisify(execFile);

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

export interface RawWindowProbe {
  pid: number;
  windowTitle: string;
  processPath?: string;
}

export interface NormalizedWindowSnapshot {
  info?: ActiveWindowInfo;
  isSelf: boolean;
}

export type WindowProbeFn = () => Promise<RawWindowProbe | undefined>;

/**
 * Normalizes a raw OS window snapshot into a clean ActiveWindowInfo + self-PID check.
 * Kept pure for unit testing across platforms.
 */
export function normalizeRawWindowProbe(
  raw: RawWindowProbe | undefined,
  selfPid = process.pid
): NormalizedWindowSnapshot {
  if (!raw) {
    return { isSelf: false };
  }

  const isSelf = raw.pid > 0 && raw.pid === selfPid;
  const title = raw.windowTitle.trim();
  const exeBase = raw.processPath
    ? path.win32.basename(raw.processPath).replace(/\.exe$/i, "").trim()
    : "";

  let appName = exeBase;

  // Windows 11 UWP apps run inside ApplicationFrameHost; infer app name from the window title suffix.
  if (appName.toLowerCase() === "applicationframehost") {
    appName = extractAppFromTitle(title);
  }

  if (!appName && title) {
    appName = extractAppFromTitle(title);
  }

  if (!appName && !title) {
    return { isSelf };
  }

  return {
    isSelf,
    info: {
      appName: appName || "External App",
      windowTitle: title,
      ...(raw.processPath ? { processPath: raw.processPath } : {}),
    },
  };
}

function extractAppFromTitle(title: string): string {
  if (!title) return "";
  const parts = title.split(/\s[-—|]\s/).map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 ? (parts[parts.length - 1] ?? title) : title;
}

interface Win32Bindings {
  GetForegroundWindow: () => unknown;
  GetWindowTextLengthW: (hwnd: unknown) => number;
  GetWindowTextW: (hwnd: unknown, buf: Buffer, maxCount: number) => number;
  GetWindowThreadProcessId: (hwnd: unknown, pidOut: [number]) => number;
  OpenProcess: (access: number, inheritHandle: boolean, pid: number) => unknown;
  QueryFullProcessImageNameW: (
    proc: unknown,
    flags: number,
    buf: Buffer,
    sizeInOut: [number]
  ) => boolean;
  CloseHandle: (handle: unknown) => boolean;
}

let cachedWin32: Win32Bindings | undefined;

function getWin32Bindings(): Win32Bindings {
  if (cachedWin32) return cachedWin32;

  const user32 = koffi.load("user32.dll");
  const kernel32 = koffi.load("kernel32.dll");

  cachedWin32 = {
    GetForegroundWindow: user32.func("void *__stdcall GetForegroundWindow()"),
    GetWindowTextLengthW: user32.func("int __stdcall GetWindowTextLengthW(void *hWnd)"),
    GetWindowTextW: user32.func(
      "int __stdcall GetWindowTextW(void *hWnd, void *lpString, int nMaxCount)"
    ),
    GetWindowThreadProcessId: user32.func(
      "uint32_t __stdcall GetWindowThreadProcessId(void *hWnd, _Out_ uint32_t *lpdwProcessId)"
    ),
    OpenProcess: kernel32.func(
      "void *__stdcall OpenProcess(uint32_t dwDesiredAccess, bool bInheritHandle, uint32_t dwProcessId)"
    ),
    QueryFullProcessImageNameW: kernel32.func(
      "bool __stdcall QueryFullProcessImageNameW(void *hProcess, uint32_t dwFlags, void *lpExeName, _Inout_ uint32_t *lpdwSize)"
    ),
    CloseHandle: kernel32.func("bool __stdcall CloseHandle(void *hObject)"),
  };

  return cachedWin32;
}

async function probeWin32ForegroundWindow(): Promise<RawWindowProbe | undefined> {
  try {
    const api = getWin32Bindings();
    const hwnd = api.GetForegroundWindow();
    if (!hwnd) return undefined;

    const textChars = Math.max(0, Math.min(2048, api.GetWindowTextLengthW(hwnd)));
    const bufChars = textChars + 1;
    const titleBuf = Buffer.alloc(bufChars * 2);
    const copiedChars = textChars > 0 ? api.GetWindowTextW(hwnd, titleBuf, bufChars) : 0;
    const windowTitle = titleBuf.toString("utf16le", 0, Math.max(0, copiedChars) * 2);

    const pidOut: [number] = [0];
    api.GetWindowThreadProcessId(hwnd, pidOut);
    const pid = pidOut[0] ?? 0;

    let processPath: string | undefined;
    if (pid > 0) {
      const proc = api.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
      if (proc) {
        try {
          const pathChars = 1024;
          const pathBuf = Buffer.alloc(pathChars * 2);
          const sizeInOut: [number] = [pathChars];
          if (api.QueryFullProcessImageNameW(proc, 0, pathBuf, sizeInOut)) {
            processPath = pathBuf.toString("utf16le", 0, (sizeInOut[0] ?? 0) * 2);
          }
        } finally {
          api.CloseHandle(proc);
        }
      }
    }

    return { pid, windowTitle, processPath };
  } catch {
    return undefined;
  }
}

async function probeMacForegroundWindow(): Promise<RawWindowProbe | undefined> {
  try {
    const script =
      'tell application "System Events" to set frontApp to first application process whose frontmost is true\n' +
      'tell application "System Events" to set appName to name of frontApp\n' +
      'tell application "System Events" to set winTitle to ""\n' +
      'try\n' +
      '  tell application "System Events" to set winTitle to name of front window of frontApp\n' +
      "end try\n" +
      'return appName & "\\n" & winTitle';

    const { stdout } = await execFileAsync("osascript", ["-e", script], {
      timeout: 750,
    });
    const [rawApp = "", rawTitle = ""] = stdout.trim().split("\n");
    if (!rawApp && !rawTitle) return undefined;
    return {
      pid: 0,
      processPath: rawApp,
      windowTitle: rawTitle,
    };
  } catch {
    return undefined;
  }
}

export function createPlatformWindowProbe(
  platform = process.platform
): WindowProbeFn {
  if (platform === "win32") {
    return probeWin32ForegroundWindow;
  }
  if (platform === "darwin") {
    return probeMacForegroundWindow;
  }
  return async () => undefined;
}

/**
 * Tracks the user's current foreground application and remembers the most recent external app
 * so in-app testing or hotkey presses do not lose target app context.
 */
export class ActiveWindowService {
  private readonly probeFn: WindowProbeFn;
  private readonly selfPid: number;
  private lastExternalWindow: ActiveWindowInfo | undefined;

  constructor(options?: { probeFn?: WindowProbeFn; selfPid?: number }) {
    this.probeFn = options?.probeFn ?? createPlatformWindowProbe();
    this.selfPid = options?.selfPid ?? process.pid;
  }

  /**
   * Captures the current OS foreground window.
   * When Flow itself is focused (e.g. clicking Record inside the dashboard),
   * optionally falls back to the last observed external window if `preferExternal` is true.
   */
  async capture(options?: { preferExternal?: boolean }): Promise<ActiveWindowInfo | undefined> {
    const raw = await this.probeFn();
    const normalized = normalizeRawWindowProbe(raw, this.selfPid);

    if (normalized.info && !normalized.isSelf) {
      this.lastExternalWindow = normalized.info;
      return normalized.info;
    }

    if (options?.preferExternal) {
      return this.lastExternalWindow;
    }

    return normalized.info;
  }

  getLastExternalWindow(): ActiveWindowInfo | undefined {
    return this.lastExternalWindow;
  }

  clearLastExternalWindow(): void {
    this.lastExternalWindow = undefined;
  }
}
