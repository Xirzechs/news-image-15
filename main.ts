// The World Today — Friday, 4 December 2026
// make.fun news-image-20261204 entry. Draws the day's verified news into a
// 1024x1024 PNG using only the Node standard library: an own 5x7 bitmap
// font and a hand-rolled PNG encoder. Deterministic: no timestamps, no
// randomness, no network.
// Output: <outDir>/entry.png where outDir is argv[2], then
// MAKEFUN_OUTPUT_DIR, then "/output".

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const NAVY = [15, 42, 74];
const NAVY_DARK = [10, 30, 54];
const RED = [122, 31, 31];
const RED_BRIGHT = [198, 48, 48];
const PAPER = [246, 244, 238];
const CARD = [255, 255, 255];
const INK = [24, 28, 36];
const GREY = [88, 96, 110];
const GOLD = [201, 162, 39];
const BLUE = [31, 92, 168];
const WHITE = [255, 255, 255];
const MIST = [196, 210, 226];

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 strings of 5 bits ("1" = filled pixel).
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
};

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

// ------------------------------------------------------------------- canvas
const pixels = new Uint8Array(W * H * 3);
function fillRect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      pixels[i] = c[0];
      pixels[i + 1] = c[1];
      pixels[i + 2] = c[2];
    }
  }
}
function setPixel(x: number, y: number, c: number[]): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  pixels[i] = c[0];
  pixels[i + 1] = c[1];
  pixels[i + 2] = c[2];
}
function drawCircle(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPixel(x, y, c);
    }
  }
}
function drawText(
  text: string,
  x: number,
  y: number,
  scale: number,
  c: number[],
  maxWidth?: number,
): void {
  if (maxWidth !== undefined && textWidth(text, scale) > maxWidth) {
    throw new Error(`text too wide: "${text}" is ${textWidth(text, scale)}px, max ${maxWidth}px`);
  }
  for (let ci = 0; ci < text.length; ci++) {
    const glyph = FONT[text[ci]];
    if (!glyph) throw new Error(`missing glyph for character: ${JSON.stringify(text[ci])}`);
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") {
          fillRect(x + ci * 6 * scale + col * scale, y + row * scale, scale, scale, c);
        }
      }
    }
  }
}
function drawTextCentered(
  text: string,
  cx: number,
  y: number,
  scale: number,
  c: number[],
  maxWidth?: number,
): void {
  drawText(text, cx - Math.floor(textWidth(text, scale) / 2), y, scale, c, maxWidth);
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(pixels.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// -------------------------------------------------------------------- layout
fillRect(0, 0, W, H, PAPER);

// Header
fillRect(0, 0, W, 104, NAVY);
fillRect(0, 104, W, 4, GOLD);
drawTextCentered("THE WORLD TODAY", W / 2, 20, 5, WHITE);
drawTextCentered("FRIDAY, 4 DECEMBER 2026", W / 2, 66, 3, MIST);

// Lead story: RBI shocks with a 50 bps hike
const LEAD_Y = 116;
fillRect(16, LEAD_Y, 992, 224, CARD);
fillRect(16, LEAD_Y, 992, 4, RED_BRIGHT);
// Gold emblem: circle with the size of the hike
drawCircle(127, 228, 62, GOLD);
drawTextCentered("+50", 127, 211, 5, NAVY);
drawText("LEAD  -  MUMBAI", 240, LEAD_Y + 22, 2, RED_BRIGHT, 700);
drawText("INDIA SHOCKS WITH RATE HIKE", 240, LEAD_Y + 50, 4, INK, 700);
const leadLines = [
  "RBI LIFTS REPO RATE 50 BPS TO 6.00%",
  "FROM 5.50%, A SURPRISE OUTSIZED HIKE",
  "INFLATION ABOVE THE TOLERANCE BAND",
  "STANCE STAYS CALIBRATED TIGHTENING",
  "FY27 GDP FORECAST RAISED TO 7.5%",
];
leadLines.forEach((line, i) => {
  drawText(line, 240, LEAD_Y + 100 + i * 24, 2, GREY, 700);
});

// Story grid: 2 columns x 3 rows, each card with a letter monogram
type Card = { kicker: string; color: number[]; mono: string; headline: string; lines: string[] };
const cards: Card[] = [
  {
    kicker: "ASIA",
    color: BLUE,
    mono: "K",
    headline: "KIM GOES HOME",
    lines: [
      "FIRST STATE VISIT IN 40 YEARS ENDS",
      "KIM RETURNS TO NORTH KOREA AT DAWN",
      "TIES TO A NEW HIGHER STAGE",
    ],
  },
  {
    kicker: "MARKETS",
    color: RED_BRIGHT,
    mono: "B",
    headline: "BITCOIN CRASHES",
    lines: [
      "DOWN 3.5% TO ABOUT $51,835",
      "LOWEST IN TWO YEARS",
      "ENCRYPTION FEARS HIT CRYPTO",
    ],
  },
  {
    kicker: "UKRAINE",
    color: BLUE,
    mono: "U",
    headline: "UKRAINE TALKS RESUME",
    lines: [
      "WITKOFF, KUSHNER MEET IN WASHINGTON",
      "TALKS RESUME FRIDAY WITH RUBIO",
      "RUBIO: WAR COULD SPREAD",
    ],
  },
  {
    kicker: "MIDDLE EAST",
    color: RED_BRIGHT,
    mono: "H",
    headline: "HORMUZ TANKER WAR",
    lines: [
      "TANKER ATTACKS GO ON INTO DECEMBER",
      "OIL HOLDS NEAR $93 A BARREL",
      "BRENT $93.00, WTI $84.38",
    ],
  },
  {
    kicker: "TECH",
    color: BLUE,
    mono: "N",
    headline: "HUANG GRILLED",
    lines: [
      "NVIDIA CHIEF FACES SENATE PANEL",
      "CHIPS TO CHINA, AFFAIR CLAIM",
      "NVIDIA SHARES DIP 0.8%",
    ],
  },
  {
    kicker: "JUSTICE",
    color: BLUE,
    mono: "D",
    headline: "DUTERTE TRIAL RESUMES",
    lines: [
      "RESSA FINISHES TESTIFYING THU",
      "SECOND WITNESS TAKES STAND FRI",
      "DUTERTE PLEADED NOT GUILTY 30 NOV",
    ],
  },
];
const CARD_W = 488;
const CARD_H = 182;
const GRID_TOP = 348;
// A card's monogram: a 28px square in the card's colour with one letter.
function drawMonogram(x: number, y: number, letter: string, c: number[]): void {
  fillRect(x, y, 28, 28, c);
  drawTextCentered(letter, x + 14, y + 7, 2, WHITE);
}
cards.forEach((card, idx) => {
  const col = idx % 2;
  const row = Math.floor(idx / 2);
  const x = 16 + col * (CARD_W + 16);
  const y = GRID_TOP + row * (CARD_H + 8);
  fillRect(x, y, CARD_W, CARD_H, CARD);
  fillRect(x, y, CARD_W, 4, card.color);
  drawMonogram(x + CARD_W - 48, y + 14, card.mono, card.color);
  drawText(card.kicker, x + 20, y + 18, 2, card.color, CARD_W - 40);
  drawText(card.headline, x + 20, y + 46, 2, INK, CARD_W - 40);
  card.lines.forEach((line, i) => {
    drawText(line, x + 20, y + 80 + i * 28, 2, GREY, CARD_W - 40);
  });
});

// Markets strip (Thursday 3 Dec closes + Friday morning — verified)
fillRect(0, 918, W, 40, RED);
drawTextCentered(
  "S&P 7,406 +0.06%  NASDAQ 24,773 +0.3%  BRENT $93.0  BITCOIN $51,835 -3.5%",
  W / 2,
  930,
  2,
  WHITE,
  1020,
);

// Footer
fillRect(0, 966, W, 58, NAVY_DARK);
drawTextCentered("SOURCES: REUTERS - RBI - KCNA - AP - AFP", W / 2, 978, 2, MIST);
drawTextCentered("US JOBS REPORT DUE TODAY", W / 2, 1002, 2, MIST);

// -------------------------------------------------------------------- output
const outDir = process.argv[2] || process.env.MAKEFUN_OUTPUT_DIR || "/output";
fs.mkdirSync(outDir, { recursive: true });
const png = encodePNG();
fs.writeFileSync(path.join(outDir, "entry.png"), png);
console.log(`wrote ${path.join(outDir, "entry.png")} (${png.length} bytes)`);
