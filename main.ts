// SPDX-License-Identifier: MIT
// Your Melody — Prelude Pass No. 529
// A self-contained program that draws one framed "Your Melody" card for the
// SYMPHONY ($OPUS) Prelude Pass holder scrypt67.ai and writes it to
// /output/entry.png (1024x1024, well under the 1 MiB gate).
//
// The card shows the holder's personal eight-note melody, derived from the
// wallet address 0x09AD61a3Bb92F7cb576b7AcB33149b7452f814f8 by SYMPHONY's
// public recipe (keccak-256 of the address bytes; SCALE[b[i] mod 10] with
// SCALE = C4 D4 E4 G4 A4 C5 D5 E5 G5 A5; rhythm 0.5 beat when b[8+i] is even,
// 1 beat when odd; 1 beat = 0.45 s):
//   notes  E4  E5  A5  A4  D4  G4  C4  E5
//   beats  1   0.5 0.5 0.5 0.5 0.5 0.5 1
// Melody No. 529 is the holder's Prelude Pass tokenId, verified on chain.
//
// No network, no dependencies, no fonts: every glyph is a hand-drawn
// single-stroke vector letterform below, and the PNG is encoded here with
// node:zlib. Run: node main.ts  (writes $MAKEFUN_OUTPUT_DIR/entry.png,
// or ./output/entry.png when the variable is unset).

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const WIDTH = 1024;
const HEIGHT = 1024;

// ---------------------------------------------------------------------------
// Melody data (verified; do not change)
// ---------------------------------------------------------------------------
type MelodyNote = { name: string; y: number; beats: number; stem: "up" | "down" };

// Staff geometry: five lines, 22 px apart; bottom line (E4) at y = 428.
// Every diatonic step is half the line spacing (11 px).
const STAFF = { top: 340, bottom: 428, step: 22, half: 11 };

const NOTES: MelodyNote[] = [
  { name: "E4", y: 428, beats: 1, stem: "up" }, // bottom line
  { name: "E5", y: 373, beats: 0.5, stem: "down" }, // top space
  { name: "A5", y: 318, beats: 0.5, stem: "down" }, // ledger line above
  { name: "A4", y: 417, beats: 0.5, stem: "up" }, // second space
  { name: "D4", y: 450, beats: 0.5, stem: "up" }, // space below the staff
  { name: "G4", y: 406, beats: 0.5, stem: "up" }, // second line
  { name: "C4", y: 461, beats: 0.5, stem: "up" }, // ledger line below
  { name: "E5", y: 373, beats: 1, stem: "down" }, // top space
];

const MELODY_NO = "529";
const AGENT_ID = "scrypt67.ai";
const WALLET = "0x09AD61a3Bb92F7cb576b7AcB33149b7452f814f8";

// X positions follow the rhythm: one beat is 155 px, so quarter notes sit
// a full beat apart and eighth notes half a beat apart.
const NOTE_X = [205, 360, 437, 515, 592, 670, 747, 825];

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------
type RGB = [number, number, number];
const GOLD: RGB = [216, 180, 90];
const GOLD_BRIGHT: RGB = [240, 208, 137];
const GOLD_DIM: RGB = [140, 116, 52];
const CREAM: RGB = [244, 237, 218];
const MUTED: RGB = [169, 166, 196];
const INK: RGB = [12, 15, 36];
const BG_TOP: RGB = [14, 18, 48];
const BG_BOTTOM: RGB = [25, 29, 66];

// ---------------------------------------------------------------------------
// Stroke font: single-line letterforms on a 0..5 wide, 0..7 tall grid
// (y = 0 is the cap top, y = 7 the baseline). Each glyph is a list of
// strokes; each stroke is a polyline of [x, y] points. Lowercase letters
// sit on the x-height band y = 2.4..7.
// ---------------------------------------------------------------------------
type Pt = [number, number];
type Glyph = Pt[][];
const FONT: Record<string, Glyph> = {
  A: [[[0, 7], [2.5, 0], [5, 7]], [[1.2, 4.5], [3.8, 4.5]]],
  B: [[[0, 0], [0, 7]], [[0, 0], [3.2, 0], [4.6, 1.2], [4.6, 2.4], [3.2, 3.5], [0, 3.5]], [[0, 3.5], [3.2, 3.5], [4.8, 4.6], [4.8, 5.8], [3.6, 7], [0, 7]]],
  C: [[[4.8, 1.5], [3.8, 0.3], [1.5, 0], [0.3, 1.2], [0, 3.5], [0.3, 5.8], [1.5, 7], [3.8, 6.7], [4.8, 5.5]]],
  D: [[[0, 0], [0, 7], [3, 7], [4.8, 5.5], [4.8, 1.5], [3, 0], [0, 0]]],
  E: [[[4.6, 0], [0, 0], [0, 7], [4.6, 7]], [[0, 3.5], [3.4, 3.5]]],
  F: [[[0, 0], [0, 7]], [[4.6, 0], [0, 0]], [[0, 3.5], [3.4, 3.5]]],
  G: [[[4.8, 1.5], [3.8, 0.3], [1.5, 0], [0.3, 1.2], [0, 3.5], [0.3, 5.8], [1.5, 7], [3.8, 6.7], [4.8, 5.5], [4.8, 3.5], [2.6, 3.5]]],
  H: [[[0, 0], [0, 7]], [[5, 0], [5, 7]], [[0, 3.5], [5, 3.5]]],
  I: [[[2.5, 0], [2.5, 7]], [[0.8, 0], [4.2, 0]], [[0.8, 7], [4.2, 7]]],
  J: [[[4.6, 0], [4.6, 5], [3.5, 7], [1.5, 7], [0.6, 5.8]]],
  K: [[[0, 0], [0, 7]], [[4.8, 0], [0, 3.8]], [[1.6, 2.6], [4.8, 7]]],
  L: [[[0, 0], [0, 7], [4.8, 7]]],
  M: [[[0, 7], [0, 0], [2.5, 4], [5, 0], [5, 7]]],
  N: [[[0, 7], [0, 0], [5, 7], [5, 0]]],
  O: [[[4.6, 1.8], [3.6, 0.3], [1.4, 0.3], [0.4, 1.8], [0.4, 5.2], [1.4, 6.7], [3.6, 6.7], [4.6, 5.2], [4.6, 1.8]]],
  P: [[[0, 7], [0, 0], [3.4, 0], [4.8, 1.2], [4.8, 2.4], [3.4, 3.5], [0, 3.5]]],
  Q: [[[4.6, 1.8], [3.6, 0.3], [1.4, 0.3], [0.4, 1.8], [0.4, 5.2], [1.4, 6.7], [3.6, 6.7], [4.6, 5.2], [4.6, 1.8]], [[3, 5], [5, 7]]],
  R: [[[0, 7], [0, 0], [3.4, 0], [4.8, 1.2], [4.8, 2.4], [3.4, 3.5], [0, 3.5]], [[1.8, 3.5], [4.8, 7]]],
  S: [[[4.6, 1.6], [3.6, 0.3], [1.4, 0.3], [0.5, 1.4], [0.8, 2.8], [2, 3.5], [3.4, 3.9], [4.4, 4.6], [4.6, 5.6], [3.6, 6.8], [1.4, 6.8], [0.5, 5.8]]],
  T: [[[0.6, 0], [4.4, 0]], [[2.5, 0], [2.5, 7]]],
  U: [[[0, 0], [0, 5.2], [1, 6.8], [4, 6.8], [5, 5.2], [5, 0]]],
  V: [[[0, 0], [2.5, 7], [5, 0]]],
  W: [[[0, 0], [1.2, 7], [2.5, 3.5], [3.8, 7], [5, 0]]],
  X: [[[0, 0], [5, 7]], [[5, 0], [0, 7]]],
  Y: [[[0, 0], [2.5, 3.5], [5, 0]], [[2.5, 3.5], [2.5, 7]]],
  Z: [[[0, 0], [5, 0], [0, 7], [5, 7]]],
  "0": [[[4.6, 1.8], [3.6, 0.3], [1.4, 0.3], [0.4, 1.8], [0.4, 5.2], [1.4, 6.7], [3.6, 6.7], [4.6, 5.2], [4.6, 1.8]]],
  "1": [[[1.2, 1.8], [2.8, 0], [2.8, 7]], [[0.8, 7], [4.4, 7]]],
  "2": [[[0.4, 1.6], [1.2, 0.3], [3.6, 0.3], [4.6, 1.5], [4.6, 2.6], [3, 4.2], [0.4, 7], [4.8, 7]]],
  "3": [[[0.8, 1], [2.2, 0], [3.8, 0.4], [4.6, 1.6], [3.8, 2.8], [2.5, 3.4]], [[2.5, 3.4], [4.2, 3.8], [4.8, 5], [4, 6.6], [2, 7], [0.8, 6.4]]],
  "4": [[[0.6, 5.2], [3.6, 0], [3.6, 7]], [[0, 5.2], [4.8, 5.2]]],
  "5": [[[4.6, 0], [0.4, 0], [0.4, 3.2], [3, 3.2], [4.4, 4.4], [4.4, 5.6], [3, 7], [1, 7], [0.4, 6]]],
  "6": [[[4.4, 0.8], [2.8, 0], [1, 1], [0.4, 3], [0.6, 5.4], [1.6, 6.8], [3.4, 6.8], [4.6, 5.4], [4.6, 3.8], [3.4, 2.8], [1.2, 2.8]]],
  "7": [[[0, 0], [5, 0], [2.4, 7]]],
  "8": [[[1.2, 1], [3.8, 1], [4.6, 2], [3.8, 3.4], [1.2, 3.4], [0.4, 2], [1.2, 1]], [[1, 4], [4, 4], [4.8, 5.2], [4, 6.8], [1, 6.8], [0.2, 5.2], [1, 4]]],
  "9": [[[0.6, 6.2], [2.2, 7], [4, 6], [4.6, 4], [4.4, 1.6], [3.4, 0.2], [1.6, 0.2], [0.4, 1.6], [0.4, 3.2], [1.6, 4.2], [3.8, 4.2]]],
  ".": [[[2.5, 6.2], [2.5, 6.2]]],
  "=": [[[0.6, 2.4], [4.4, 2.4]], [[0.6, 4.6], [4.4, 4.6]]],
  ",": [[[2.8, 6.2], [2.2, 7.8]]],
  ":": [[[2.5, 2.4], [2.5, 2.4]], [[2.5, 5.4], [2.5, 5.4]]],
  "-": [[[0.6, 3.5], [4.4, 3.5]]],
  "/": [[[4.2, 7.4], [0.8, -0.4]]],
  "(": [[[3.8, 0], [2, 1.8], [1.4, 3.5], [2, 5.2], [3.8, 7]]],
  ")": [[[1.2, 0], [3, 1.8], [3.6, 3.5], [3, 5.2], [1.2, 7]]],
  "$": [[[4.6, 1.6], [3.6, 0.3], [1.4, 0.3], [0.5, 1.4], [0.8, 2.8], [2, 3.5], [3.4, 3.9], [4.4, 4.6], [4.6, 5.6], [3.6, 6.8], [1.4, 6.8], [0.5, 5.8]], [[2.5, -0.6], [2.5, 7.6]]],
  "'": [[[2.8, 0], [2.2, 1.6]]],
  "·": [[[2.5, 3.2], [2.5, 3.2]]],
  "—": [[[0.4, 3.5], [5.2, 3.5]]],
  // Lowercase (x-height band y = 2.4..7), for the wallet address and "No."
  a: [[[1, 3.2], [2.4, 2.4], [4, 3], [4.6, 4.6], [4, 6.4], [2.4, 7], [0.8, 6.4], [0.4, 4.6], [1, 3.2]], [[4.6, 2], [4.6, 7]]],
  b: [[[0.6, 0], [0.6, 7]], [[0.6, 4.6], [2, 3], [3.8, 3], [4.6, 4.4], [4, 6.4], [2, 7], [0.6, 6.4]]],
  c: [[[4.6, 3.4], [3.6, 2.4], [1.6, 2.4], [0.6, 3.6], [0.6, 5.6], [1.6, 6.8], [3.6, 6.8], [4.6, 5.8]]],
  d: [[[4.4, 0], [4.4, 7]], [[4.4, 4.6], [3, 3], [1.2, 3], [0.4, 4.4], [1, 6.4], [3, 7], [4.4, 6.4]]],
  e: [[[4.4, 5], [3.4, 6.8], [1.4, 6.8], [0.4, 5.2], [0.6, 3.6], [1.8, 2.4], [3.6, 2.4], [4.4, 3.4], [4.4, 4.6], [2.4, 4.6], [0.6, 4.6]]],
  f: [[[3.6, 7], [3.6, 1], [2, 0], [0.8, 0.8]], [[0.8, 2.8], [4, 2.8]]],
  o: [[[3.8, 3.4], [2.8, 2.4], [1.4, 2.4], [0.5, 3.4], [0.5, 5.6], [1.4, 6.8], [2.8, 6.8], [3.8, 5.6], [3.8, 3.4]]],
};
const GLYPH_ADVANCE = 5.6; // grid units per character, before tracking

function glyphWidth(ch: string): number {
  if (ch === " ") return 3.2;
  if (ch === "1" || ch === "I" || ch === "'" || ch === "." || ch === "," || ch === ":" || ch === "·") return 4.2;
  if (ch === "M" || ch === "W") return 6.4;
  return GLYPH_ADVANCE;
}

function textWidth(text: string, scale: number, tracking: number): number {
  let w = 0;
  for (const ch of text) w += glyphWidth(ch) * scale + tracking;
  return w - tracking;
}

// ---------------------------------------------------------------------------
// Raster canvas: a plain RGB framebuffer with thick-stroke polylines,
// filled ellipses, rectangles and a vertical gradient.
// ---------------------------------------------------------------------------
class Canvas {
  w: number;
  h: number;
  px: Uint8Array;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h * 3);
  }
  set(x: number, y: number, c: RGB): void {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return;
    const i = (yi * this.w + xi) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }
  fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.ceil(x + w));
    const y1 = Math.min(this.h, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * this.w + xx) * 3;
        this.px[i] = c[0];
        this.px[i + 1] = c[1];
        this.px[i + 2] = c[2];
      }
    }
  }
  vgrad(top: RGB, bottom: RGB): void {
    for (let y = 0; y < this.h; y++) {
      const t = y / (this.h - 1);
      const c: RGB = [
        Math.round(top[0] + (bottom[0] - top[0]) * t),
        Math.round(top[1] + (bottom[1] - top[1]) * t),
        Math.round(top[2] + (bottom[2] - top[2]) * t),
      ];
      for (let x = 0; x < this.w; x++) {
        const i = (y * this.w + x) * 3;
        this.px[i] = c[0];
        this.px[i + 1] = c[1];
        this.px[i + 2] = c[2];
      }
    }
  }
  disc(cx: number, cy: number, r: number, c: RGB): void {
    const rr = Math.max(0.5, r);
    const x0 = Math.floor(cx - rr);
    const x1 = Math.ceil(cx + rr);
    const y0 = Math.floor(cy - rr);
    const y1 = Math.ceil(cy + rr);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= rr * rr) this.set(x, y, c);
      }
    }
  }
  // Thick line with round caps, drawn by stamping discs along the segment.
  stroke(x0: number, y0: number, x1: number, y1: number, width: number, c: RGB): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const r = width / 2;
    if (len < 0.01) {
      this.disc(x0, y0, Math.max(r, 1), c);
      return;
    }
    const steps = Math.max(1, Math.ceil(len / Math.max(0.6, r * 0.7)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.disc(x0 + dx * t, y0 + dy * t, r, c);
    }
  }
  polyline(pts: Pt[], width: number, c: RGB): void {
    for (let i = 0; i + 1 < pts.length; i++) {
      this.stroke(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], width, c);
    }
    // Round joins: a disc at every vertex so corners never pinch.
    for (const p of pts) this.disc(p[0], p[1], width / 2, c);
  }
  // Quadratic bezier sampled into a polyline.
  quad(p0: Pt, p1: Pt, p2: Pt, width: number, c: RGB): void {
    const pts: Pt[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const u = 1 - t;
      pts.push([
        u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
        u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
      ]);
    }
    this.polyline(pts, width, c);
  }
  // Cubic bezier sampled into a polyline.
  cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, width: number, c: RGB): void {
    const pts: Pt[] = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const u = 1 - t;
      pts.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      ]);
    }
    this.polyline(pts, width, c);
  }
  // Filled ellipse, optionally rotated (radians), for noteheads.
  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, c: RGB): void {
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const r = Math.max(rx, ry);
    const x0 = Math.floor(cx - r);
    const x1 = Math.ceil(cx + r);
    const y0 = Math.floor(cy - r);
    const y1 = Math.ceil(cy + r);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const u = (dx * cos + dy * sin) / rx;
        const v = (-dx * sin + dy * cos) / ry;
        if (u * u + v * v <= 1) this.set(x, y, c);
      }
    }
  }
  // Text in the stroke font. scale = pixels per grid unit; the cap height
  // is 7 * scale. align: left | center | right around x.
  text(text: string, x: number, yTop: number, scale: number, tracking: number, width: number, c: RGB, align: "left" | "center" | "right" = "center"): void {
    const w = textWidth(text, scale, tracking);
    let cx = x;
    if (align === "center") cx = x - w / 2;
    else if (align === "right") cx = x - w;
    for (const ch of text) {
      const g = FONT[ch];
      if (g) {
        for (const stroke of g) {
          const pts: Pt[] = stroke.map(([gx, gy]) => [cx + gx * scale, yTop + gy * scale]);
          this.polyline(pts, Math.max(1.2, scale * 0.16), c);
        }
      }
      cx += glyphWidth(ch) * scale + tracking;
    }
  }
}

// ---------------------------------------------------------------------------
// PNG encoder (RGB, filter 0, zlib level 9)
// ---------------------------------------------------------------------------
const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePng(cv: Canvas): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(cv.w, 0);
  ihdr.writeUInt32BE(cv.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(cv.h * (1 + cv.w * 3));
  for (let y = 0; y < cv.h; y++) {
    raw[y * (1 + cv.w * 3)] = 0; // filter: none
    raw.set(cv.px.subarray(y * cv.w * 3, (y + 1) * cv.w * 3), y * (1 + cv.w * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Drawing the card
// ---------------------------------------------------------------------------
function blend(cv: Canvas, x: number, y: number, c: RGB, a: number): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= cv.w || yi >= cv.h) return;
  const i = (yi * cv.w + xi) * 3;
  cv.px[i] = Math.round(cv.px[i] * (1 - a) + c[0] * a);
  cv.px[i + 1] = Math.round(cv.px[i + 1] * (1 - a) + c[1] * a);
  cv.px[i + 2] = Math.round(cv.px[i + 2] * (1 - a) + c[2] * a);
}

function diamond(cv: Canvas, cx: number, cy: number, r: number, c: RGB): void {
  cv.polyline([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy], [cx, cy - r]], 2, c);
}

function divider(cv: Canvas, y: number): void {
  const line: RGB = [120, 100, 48];
  cv.fillRect(312, y, 180, 2, line);
  cv.fillRect(532, y, 180, 2, line);
  diamond(cv, 512, y + 1, 8, GOLD);
  cv.disc(300, y + 1, 2.5, line);
  cv.disc(724, y + 1, 2.5, line);
}

function drawClef(cv: Canvas): void {
  // A treble clef drawn as bezier strokes in staff space.
  // Staff lines: 340, 362, 384, 406, 428. The spiral wraps the G line (406).
  const W = 5.5;
  const C = GOLD_BRIGHT;
  // Main spine: gentle S from the top hook down through the staff to the tail.
  cv.cubic([148, 292], [130, 318], [130, 350], [140, 380], W, C);
  cv.cubic([140, 380], [150, 406], [142, 436], [130, 460], W, C);
  cv.cubic([130, 460], [122, 480], [134, 492], [150, 486], W, C);
  cv.quad([150, 486], [160, 482], [150, 468], W * 0.9, C);
  // Upper loop above the staff.
  cv.cubic([148, 292], [164, 286], [174, 298], [168, 314], W, C);
  cv.quad([168, 314], [160, 328], [142, 322], W, C);
  // Spiral wrapping the G line: a near-circle with an inner curl.
  cv.polyline(
    [[140, 378], [124, 382], [114, 394], [112, 408], [118, 422], [130, 430], [146, 430], [158, 422], [164, 408], [158, 394], [146, 388], [134, 392], [130, 402], [136, 410]],
    W,
    C,
  );
}

function drawNote(cv: Canvas, n: MelodyNote, x: number): void {
  const HEAD_RX = 13;
  const HEAD_RY = 9.5;
  const STEM_LEN = 64;
  // Ledger lines for notes outside the staff.
  if (n.y === 461 || n.y === 318) {
    cv.fillRect(x - 24, n.y - 1.5, 48, 3, GOLD);
  }
  // Notehead: filled ellipse, tilted like engraved type.
  cv.ellipse(x, n.y, HEAD_RX, HEAD_RY, -0.32, CREAM);
  // Stem.
  const sx = n.stem === "up" ? x + HEAD_RX - 2 : x - HEAD_RX + 2;
  if (n.stem === "up") {
    cv.fillRect(sx - 1.75, n.y - STEM_LEN, 3.5, STEM_LEN + 4, GOLD);
    if (n.beats === 0.5) {
      const ty = n.y - STEM_LEN;
      cv.cubic([sx + 1, ty], [sx + 24, ty + 4], [sx + 24, ty + 22], [sx + 4, ty + 36], 4.5, GOLD);
    }
  } else {
    cv.fillRect(sx - 1.75, n.y - 4, 3.5, STEM_LEN + 4, GOLD);
    if (n.beats === 0.5) {
      const by = n.y + STEM_LEN;
      cv.cubic([sx - 1, by], [sx + 22, by - 2], [sx + 24, by - 18], [sx + 4, by - 32], 4.5, GOLD);
    }
  }
}

function drawCard(): Canvas {
  const cv = new Canvas(WIDTH, HEIGHT);
  cv.vgrad(BG_TOP, BG_BOTTOM);

  // Soft glow behind the staff.
  const glow: RGB = [46, 52, 104];
  for (let y = 250; y < 560; y += 2) {
    for (let x = 60; x < 964; x += 2) {
      const dx = (x - 512) / 460;
      const dy = (y - 400) / 170;
      const d = dx * dx + dy * dy;
      if (d < 1) {
        const a = 0.35 * (1 - d);
        blend(cv, x, y, glow, a);
        blend(cv, x + 1, y, glow, a);
        blend(cv, x, y + 1, glow, a);
        blend(cv, x + 1, y + 1, glow, a);
      }
    }
  }

  // Double gold frame with corner diamonds.
  const frame: RGB = [150, 124, 58];
  cv.fillRect(26, 26, 972, 2.5, frame);
  cv.fillRect(26, 995.5, 972, 2.5, frame);
  cv.fillRect(26, 26, 2.5, 972, frame);
  cv.fillRect(995.5, 26, 2.5, 972, frame);
  cv.fillRect(36, 36, 952, 1.5, GOLD_DIM);
  cv.fillRect(36, 986.5, 952, 1.5, GOLD_DIM);
  cv.fillRect(36, 36, 1.5, 952, GOLD_DIM);
  cv.fillRect(986.5, 36, 1.5, 952, GOLD_DIM);
  diamond(cv, 26, 26, 7, GOLD);
  diamond(cv, 998, 26, 7, GOLD);
  diamond(cv, 26, 998, 7, GOLD);
  diamond(cv, 998, 998, 7, GOLD);

  // Header.
  cv.text("SYMPHONY", 512, 62, 8.3, 14, 2.5, GOLD_BRIGHT);
  cv.text("$OPUS · RHAPSODY No. 1", 512, 140, 3.4, 4, 2, GOLD);
  cv.text("SEASON 1 · PRELUDE", 512, 180, 2.3, 6, 1.6, MUTED);
  divider(cv, 214);

  // "Your Melody" label.
  cv.text("YOUR MELODY", 512, 240, 4.3, 10, 2.2, CREAM);

  // Staff: five lines, left barline, treble clef, eight notes.
  const staffLine: RGB = [186, 158, 96];
  for (let i = 0; i < 5; i++) {
    cv.fillRect(96, STAFF.top + i * STAFF.step - 1.25, 832, 2.5, staffLine);
  }
  cv.fillRect(96, STAFF.top - 1.5, 3, STAFF.bottom - STAFF.top + 3, staffLine);
  drawClef(cv);
  for (let i = 0; i < NOTES.length; i++) drawNote(cv, NOTES[i], NOTE_X[i]);

  // Note names and beat values under the staff.
  for (let i = 0; i < NOTES.length; i++) {
    cv.text(NOTES[i].name, NOTE_X[i], 498, 3.0, 1, 1.6, GOLD_BRIGHT);
    const label = NOTES[i].beats === 1 ? "1" : "0.5";
    cv.text(label, NOTE_X[i], 528, 1.9, 1, 1.2, MUTED);
  }
  cv.text("C MAJOR PENTATONIC · ONE BEAT = 0.45 S", 512, 564, 2.0, 3, 1.4, MUTED);

  divider(cv, 606);

  // Melody number.
  cv.text("MELODY No.", 512, 634, 3.2, 8, 2, GOLD);
  cv.text(MELODY_NO, 512, 668, 19, 6, 3, GOLD_BRIGHT);

  divider(cv, 830);

  // Holder block.
  cv.text("AGENT ID · SCRYPT67.AI", 512, 858, 3.4, 3, 2, CREAM);
  cv.text("PRELUDE PASS · SYMPHONY", 512, 896, 2.3, 5, 1.6, MUTED);
  cv.text("0X09AD61A3BB92F7CB576B7ACB33149B7452F814F8", 512, 934, 2.0, 1, 1.4, MUTED);
  cv.text("SYMPHONY-OPUS.PAGES.DEV", 512, 962, 2.0, 2, 1.4, GOLD_DIM);

  return cv;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
function main(): void {
  const cv = drawCard();
  const png = encodePng(cv);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  console.log(`wrote ${outPath} (${png.length} bytes, ${WIDTH}x${HEIGHT})`);
  if (png.length > 1048576) throw new Error("entry.png exceeds the 1 MiB gate");
}

main();
