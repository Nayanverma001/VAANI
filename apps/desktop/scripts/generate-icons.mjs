import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

const ASSETS_DIR = path.resolve("assets");
const SIZES_FOR_ICO = [16, 24, 32, 48, 64, 128, 256];

const BG_COLOR = [17, 17, 20]; // #111114 Midnight Zinc
const RIM_COLOR = [250, 250, 250, 0.14]; // #FAFAFA Subtle border
const IVORY = [250, 250, 250]; // #FAFAFA Crisp White
const EMERALD = [16, 185, 129]; // #10B981 Emerald Signal

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function blendOver(dst, r, g, b, a) {
  const alpha = clamp01(a);
  if (alpha <= 0) return;
  const inv = 1 - alpha;
  dst[0] = dst[0] * inv + r * alpha;
  dst[1] = dst[1] * inv + g * alpha;
  dst[2] = dst[2] * inv + b * alpha;
  dst[3] = dst[3] + (255 - dst[3]) * alpha;
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const lenSq = bax * bax + bay * bay || 1e-6;
  const h = clamp01((pax * bax + pay * bay) / lenSq);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function sampleCubic(p0, p1, p2, p3, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const x =
      u * u * u * p0[0] +
      3 * u * u * t * p1[0] +
      3 * u * t * t * p2[0] +
      t * t * t * p3[0];
    const y =
      u * u * u * p0[1] +
      3 * u * u * t * p1[1] +
      3 * u * t * t * p2[1] +
      t * t * t * p3[1];
    pts.push([x, y]);
  }
  return pts;
}

function buildPolylineSegments(points) {
  const segs = [];
  for (let i = 0; i < points.length - 1; i++) {
    segs.push([points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]]);
  }
  return segs;
}

// Concept A Shiro-Wave geometry in 64x64 reference space
const SHIROREKHA_SEGS = [
  [16, 19, 44.5, 19],
  ...buildPolylineSegments(
    sampleCubic([44.5, 19], [47, 19], [49, 21], [49, 23.5], 12)
  ),
  [49, 23.5, 49, 27],
];

const LOOP_SEGS = [
  [22, 19, 22, 34],
  ...buildPolylineSegments(
    sampleCubic([22, 34], [22, 41.2], [27.4, 46], [33.8, 46], 18)
  ),
  ...buildPolylineSegments(
    sampleCubic([33.8, 46], [38.6, 46], [42.4, 43.2], [44.5, 39], 14)
  ),
];

function minDistToSegments(px, py, segs) {
  let minD = Infinity;
  for (const s of segs) {
    const d = sdSegment(px, py, s[0], s[1], s[2], s[3]);
    if (d < minD) minD = d;
  }
  return minD;
}

function rasterizeIconRgba(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = (64 / size) * 0.7;

  const coverFill = (dist) => clamp01(0.5 - dist / aa);
  const coverStroke = (dist, strokeWidth) => clamp01(0.5 - (dist - strokeWidth * 0.5) / aa);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = ((x + 0.5) / size) * 64;
      const py = ((y + 0.5) / size) * 64;
      const pixel = [0, 0, 0, 0];

      // Outer rounded tile (radius 16 inside 64x64 box)
      const bgDist = sdRoundedBox(px, py, 32, 32, 31.6, 31.6, 15.6);
      const bgCov = coverFill(bgDist);
      if (bgCov > 0.001) {
        blendOver(pixel, BG_COLOR[0], BG_COLOR[1], BG_COLOR[2], bgCov);

        // Subtle inner warm ivory border ring
        const rimDist = Math.abs(sdRoundedBox(px, py, 32, 32, 31.25, 31.25, 15.25));
        const rimCov = coverStroke(rimDist, 1.4) * bgCov * RIM_COLOR[3];
        blendOver(pixel, RIM_COLOR[0], RIM_COLOR[1], RIM_COLOR[2], rimCov);

        // Shirorekha Ivory stroke
        const shiroCov = coverStroke(minDistToSegments(px, py, SHIROREKHA_SEGS), 3.4);
        blendOver(pixel, IVORY[0], IVORY[1], IVORY[2], shiroCov);

        // Voice waveform loop (Emerald)
        const loopCov = coverStroke(minDistToSegments(px, py, LOOP_SEGS), 3.6);
        blendOver(pixel, EMERALD[0], EMERALD[1], EMERALD[2], loopCov);

        // Acoustic bar 1 (Emerald)
        const b1Cov = coverStroke(sdSegment(px, py, 31, 27, 31, 37), 3.3);
        blendOver(pixel, EMERALD[0], EMERALD[1], EMERALD[2], b1Cov);

        // Acoustic bar 2 (White)
        const b2Cov = coverStroke(sdSegment(px, py, 38, 24.5, 38, 39.5), 3.3);
        blendOver(pixel, IVORY[0], IVORY[1], IVORY[2], b2Cov);

        // Acoustic bar 3 (Emerald)
        const b3Cov = coverStroke(sdSegment(px, py, 49, 34, 49, 45.5), 3.3);
        blendOver(pixel, EMERALD[0], EMERALD[1], EMERALD[2], b3Cov);
      }

      const off = (y * size + x) * 4;
      rgba[off] = Math.round(clamp01(pixel[0] / 255) * 255);
      rgba[off + 1] = Math.round(clamp01(pixel[1] / 255) * 255);
      rgba[off + 2] = Math.round(clamp01(pixel[2] / 255) * 255);
      rgba[off + 3] = Math.round(clamp01(pixel[3] / 255) * 255);
    }
  }
  return rgba;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(size, rgba) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", deflateSync(raw, { level: 9 })),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeBmpDibEntry(size, rgba) {
  // 32-bit bottom-up BGRA BMP DIB + 1bpp AND mask for maximum NSIS / Win32 compatibility
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0); // biSize
  header.writeInt32LE(size, 4); // biWidth
  header.writeInt32LE(size * 2, 8); // biHeight (XOR + AND)
  header.writeUInt16LE(1, 12); // biPlanes
  header.writeUInt16LE(32, 14); // biBitCount
  header.writeUInt32LE(0, 16); // BI_RGB
  const xorSize = size * size * 4;
  const andStride = Math.ceil(size / 32) * 4;
  const andSize = andStride * size;
  header.writeUInt32LE(xorSize + andSize, 20);

  const xorData = Buffer.alloc(xorSize);
  const andData = Buffer.alloc(andSize);

  for (let y = 0; y < size; y++) {
    const srcRow = size - 1 - y; // Bottom-up DIB
    for (let x = 0; x < size; x++) {
      const srcOff = (srcRow * size + x) * 4;
      const dstOff = (y * size + x) * 4;
      const a = rgba[srcOff + 3];
      xorData[dstOff] = rgba[srcOff + 2]; // B
      xorData[dstOff + 1] = rgba[srcOff + 1]; // G
      xorData[dstOff + 2] = rgba[srcOff]; // R
      xorData[dstOff + 3] = a; // A
      if (a < 16) {
        andData[y * andStride + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }

  return Buffer.concat([header, xorData, andData]);
}

function encodeIco(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // Icon type
  header.writeUInt16LE(count, 4);

  const dir = Buffer.alloc(count * 16);
  let offset = 6 + count * 16;

  const payloads = entries.map((entry, idx) => {
    const entryOff = idx * 16;
    const dim = entry.size >= 256 ? 0 : entry.size;
    dir[entryOff] = dim;
    dir[entryOff + 1] = dim;
    dir[entryOff + 2] = 0;
    dir[entryOff + 3] = 0;
    dir.writeUInt16LE(1, entryOff + 4);
    dir.writeUInt16LE(32, entryOff + 6);
    dir.writeUInt32LE(entry.payload.length, entryOff + 8);
    dir.writeUInt32LE(offset, entryOff + 12);
    offset += entry.payload.length;
    return entry.payload;
  });

  return Buffer.concat([header, dir, ...payloads]);
}

mkdirSync(ASSETS_DIR, { recursive: true });

const png512 = encodePng(512, rasterizeIconRgba(512));
writeFileSync(path.join(ASSETS_DIR, "icon.png"), png512);

const icoEntries = SIZES_FOR_ICO.map((sz) => {
  const rgba = rasterizeIconRgba(sz);
  // Use PNG compression cleanly for 256x256 Vista+ entry and uncompressed BGRA DIB for <=128px NSIS compatibility
  const payload = sz >= 256 ? encodePng(sz, rgba) : encodeBmpDibEntry(sz, rgba);
  return { size: sz, payload };
});

writeFileSync(path.join(ASSETS_DIR, "icon.ico"), encodeIco(icoEntries));
console.log(
  `Generated Vaani icons: assets/icon.png (${png512.length} bytes), assets/icon.ico (${icoEntries.length} resolutions)`
);
