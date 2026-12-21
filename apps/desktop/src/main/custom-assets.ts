import { copyFile, mkdir, readdir, readFile, stat, unlink } from "node:fs/promises";
import path from "node:path";

const ALLOWED_IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const ALLOWED_FONT_EXTS = new Set([".ttf", ".otf", ".woff", ".woff2"]);

const MAX_WALLPAPER_BYTES = 15 * 1024 * 1024;
const MAX_FONT_BYTES = 8 * 1024 * 1024;

const MIME_BY_EXT: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

export interface CustomAssetsInfo {
  backgroundUrl?: string;
  backgroundName?: string;
  fontUrl?: string;
  fontName?: string;
}

/**
 * Manages user-uploaded local wallpaper images and fonts inside `userData/custom-assets/`
 * served cleanly via the privileged `vaani-asset://` protocol with strict path safety.
 */
export class CustomAssetsStore {
  private readonly dir: string;

  constructor(userDataPath: string) {
    this.dir = path.join(userDataPath, "custom-assets");
  }

  private async ensureDir(): Promise<void> {
    await mkdir(this.dir, { recursive: true });
  }

  private async findByPrefix(prefix: "wallpaper" | "custom-font"): Promise<string | undefined> {
    try {
      const files = await readdir(this.dir);
      return files.find((f) => f.startsWith(`${prefix}.`));
    } catch {
      return undefined;
    }
  }

  private async clearPrefix(prefix: "wallpaper" | "custom-font"): Promise<void> {
    try {
      const files = await readdir(this.dir);
      for (const f of files) {
        if (f.startsWith(`${prefix}.`)) {
          await unlink(path.join(this.dir, f)).catch(() => undefined);
        }
      }
    } catch {
      // Directory may not exist yet
    }
  }

  async getInfo(names?: {
    backgroundName?: string;
    fontName?: string;
  }): Promise<CustomAssetsInfo> {
    const wp = await this.findByPrefix("wallpaper");
    const font = await this.findByPrefix("custom-font");
    return {
      ...(wp
        ? {
            backgroundUrl: `vaani-asset://wallpaper/${encodeURIComponent(wp)}`,
            backgroundName: names?.backgroundName ?? wp,
          }
        : {}),
      ...(font
        ? {
            fontUrl: `vaani-asset://font/${encodeURIComponent(font)}`,
            fontName: names?.fontName ?? font,
          }
        : {}),
    };
  }

  async saveWallpaper(sourcePath: string): Promise<{ url: string; displayName: string }> {
    const ext = path.extname(sourcePath).toLowerCase();
    if (!ALLOWED_IMAGE_EXTS.has(ext)) {
      throw new Error("Unsupported image format. Choose PNG, JPG, WebP, or GIF.");
    }
    const info = await stat(sourcePath);
    if (!info.isFile() || info.size === 0) {
      throw new Error("Selected image file is empty.");
    }
    if (info.size > MAX_WALLPAPER_BYTES) {
      throw new Error("Image is larger than 15 MB. Please choose a smaller wallpaper.");
    }

    await this.ensureDir();
    await this.clearPrefix("wallpaper");
    const safeName = `wallpaper.${Date.now()}${ext}`;
    await copyFile(sourcePath, path.join(this.dir, safeName));
    return {
      url: `vaani-asset://wallpaper/${encodeURIComponent(safeName)}`,
      displayName: path.basename(sourcePath),
    };
  }

  async saveFont(sourcePath: string): Promise<{ url: string; displayName: string }> {
    const ext = path.extname(sourcePath).toLowerCase();
    if (!ALLOWED_FONT_EXTS.has(ext)) {
      throw new Error("Unsupported font format. Choose TTF, OTF, WOFF, or WOFF2.");
    }
    const info = await stat(sourcePath);
    if (!info.isFile() || info.size === 0) {
      throw new Error("Selected font file is empty.");
    }
    if (info.size > MAX_FONT_BYTES) {
      throw new Error("Font file is larger than 8 MB.");
    }

    await this.ensureDir();
    await this.clearPrefix("custom-font");
    const safeName = `custom-font.${Date.now()}${ext}`;
    await copyFile(sourcePath, path.join(this.dir, safeName));
    return {
      url: `vaani-asset://font/${encodeURIComponent(safeName)}`,
      displayName: path.basename(sourcePath, ext),
    };
  }

  async clearWallpaper(): Promise<void> {
    await this.clearPrefix("wallpaper");
  }

  async clearFont(): Promise<void> {
    await this.clearPrefix("custom-font");
  }

  async readProtocolResponse(requestUrl: string): Promise<Response> {
    let parsed: URL;
    try {
      parsed = new URL(requestUrl);
    } catch {
      return new Response("Invalid asset URL", { status: 400 });
    }

    const bucket = parsed.hostname;
    if (bucket !== "wallpaper" && bucket !== "font") {
      return new Response("Forbidden asset bucket", { status: 403 });
    }

    const rawName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
    const baseName = path.basename(rawName);
    const expectedPrefix = bucket === "wallpaper" ? "wallpaper." : "custom-font.";
    if (!baseName || baseName !== rawName || !baseName.startsWith(expectedPrefix)) {
      return new Response("Forbidden asset path", { status: 403 });
    }

    const ext = path.extname(baseName).toLowerCase();
    const mime = MIME_BY_EXT[ext];
    if (!mime) {
      return new Response("Unsupported asset type", { status: 415 });
    }

    try {
      const fullPath = path.join(this.dir, baseName);
      const bytes = await readFile(fullPath);
      return new Response(new Uint8Array(bytes), {
        status: 200,
        headers: {
          "Content-Type": mime,
          "Cache-Control": "no-store",
        },
      });
    } catch {
      return new Response("Asset not found", { status: 404 });
    }
  }
}
