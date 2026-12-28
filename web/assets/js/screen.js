// An 80x25 VGA text screen drawn on a canvas, with the Clipper calls that use it.

export const ROWS = 25;
export const COLS = 80;
const CELL_W = 9;
const CELL_H = 16;

const PALETTE = [
  0x000000, 0x0000aa, 0x00aa00, 0x00aaaa, 0xaa0000, 0xaa00aa, 0xaa5500, 0xaaaaaa,
  0x555555, 0x5555ff, 0x55ff55, 0x55ffff, 0xff5555, 0xff55ff, 0xffff55, 0xffffff,
];

const CP437 =
  "\0☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼" +
  " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~⌂" +
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐" +
  "└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0";
const CODES = new Map([...CP437].map((ch, code) => [ch, code]));

export const inCharset = (ch) => CODES.has(ch);

const BRICK = CODES.get("█");
const SPACE = 32;
export const SINGLE = "┌─┐│┘─└│";
export const DOUBLE = "╔═╗║╝═╚║";

const chars = new Uint8Array(ROWS * COLS).fill(SPACE);
const attrs = new Uint8Array(ROWS * COLS);
let font;
let view;
let work;
let image;
let pixels;
let queued = false;
let current = { std: 7, enh: 0x70, uns: 0x70 };
const cursor = { on: false, row: 0, col: 0, lit: true };
let pointer = null;
let onPaint = () => {};

// "GR+/B*" is Clipper for bright brown on blue. The program turns blinking off,
// so * selects a bright background instead.
const LETTERS = { N: 0, B: 1, G: 2, BG: 3, R: 4, RB: 5, GR: 6, W: 7 };
function attribute(spec) {
  const [fg, bg = "N"] = spec.split("/");
  return LETTERS[fg.replace(/[+*]/g, "")] | (spec.includes("+") ? 8 : 0) |
    (LETTERS[bg.replace(/[+*]/g, "")] << 4) | (spec.includes("*") ? 128 : 0);
}

function parse(spec) {
  const parts = spec.split(",");
  const enh = parts[1] ? attribute(parts[1]) : 0x70;
  return { std: attribute(parts[0]), enh, uns: parts[4] ? attribute(parts[4]) : enh };
}

export function setColor(spec) {
  current = typeof spec === "string" ? parse(spec) : spec;
}
export const getColor = () => current;

export function initScreen(canvas, fontBytes, painted) {
  font = fontBytes;
  view = canvas;
  onPaint = painted;
  work = document.createElement("canvas");
  work.width = COLS * CELL_W;
  work.height = ROWS * CELL_H;
  image = work.getContext("2d").createImageData(work.width, work.height);
  pixels = new Uint32Array(image.data.buffer);
  new ResizeObserver(fit).observe(canvas);
  fit();
  setInterval(() => {
    cursor.lit = !cursor.lit;
    if (cursor.on) refresh();
  }, 267);
}

// Scale up by a whole number, then let CSS shrink to fit: every pixel stays even.
function fit() {
  const want = (view.clientWidth * window.devicePixelRatio) / work.width;
  const scale = Math.min(5, Math.max(1, Math.ceil(want - 0.01)));
  if (view.width !== work.width * scale) {
    view.width = work.width * scale;
    view.height = work.height * scale;
  }
  refresh();
}

function refresh() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(paint);
}

const RGBA = PALETTE.map((c) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0);

function paint() {
  queued = false;
  for (let at = 0; at < ROWS * COLS; at++) {
    const row = Math.floor(at / COLS);
    const col = at % COLS;
    let attr = attrs[at];
    if (pointer && pointer.row === row && pointer.col === col) attr ^= 0x77;
    const code = chars[at];
    const fg = RGBA[attr & 15];
    const bg = RGBA[attr >> 4];
    const ninth = code >= 0xc0 && code <= 0xdf;
    const underline = cursor.on && cursor.lit && cursor.row === row && cursor.col === col;
    for (let y = 0; y < CELL_H; y++) {
      const bits = underline && (y === 13 || y === 14) ? 255 : font[code * CELL_H + y];
      let out = (row * CELL_H + y) * work.width + col * CELL_W;
      for (let x = 7; x >= 0; x--) pixels[out++] = (bits >> x) & 1 ? fg : bg;
      pixels[out] = (ninth || underline) && bits & 1 ? fg : bg;
    }
  }
  work.getContext("2d").putImageData(image, 0, 0);
  const ctx = view.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(work, 0, 0, view.width, view.height);
  onPaint();
}

function put(row, col, code, attr) {
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;
  chars[row * COLS + col] = code;
  attrs[row * COLS + col] = attr;
}

function write(row, col, text, attr) {
  let at = col;
  for (const ch of String(text)) put(row, at++, CODES.get(ch) ?? 63, attr);
  refresh();
}

/** @ row,col SAY text COLOR color */
export function say(row, col, text, color) {
  write(row, col, text, color === undefined ? current.std : attribute(color.split(",")[0]));
}
export const sayAttr = write;

/** @ r1,c1 CLEAR TO r2,c2 */
export function clear(r1 = 0, c1 = 0, r2 = ROWS - 1, c2 = COLS - 1) {
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) put(r, c, SPACE, current.std);
  refresh();
}

/** @ r1,c1,r2,c2 BOX style: draws the frame only. */
export function frame(r1, c1, r2, c2, style) {
  const [tl, h, tr, v, br, , bl] = style;
  say(r1, c1, tl + h.repeat(c2 - c1 - 1) + tr);
  say(r2, c1, bl + h.repeat(c2 - c1 - 1) + br);
  for (let r = r1 + 1; r < r2; r++) {
    say(r, c1, v);
    say(r, c2, v);
  }
}

/** The brick wall. */
export function wall(r1, c1, r2, c2, attr) {
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) put(r, c, BRICK, attr);
  refresh();
}

export const saveScreen = () => [chars.slice(), attrs.slice()];
export function restoreScreen([c, a]) {
  chars.set(c);
  attrs.set(a);
  refresh();
}

export function setCursor(on) {
  cursor.on = on;
  refresh();
}
export function moveCursor(row, col) {
  cursor.row = row;
  cursor.col = col;
  cursor.lit = true;
  refresh();
}
export function setPointer(cell) {
  pointer = cell;
  refresh();
}

export function screenText() {
  const lines = [];
  for (let r = 0; r < ROWS; r++) {
    let line = "";
    for (let c = 0; c < COLS; c++) {
      const code = chars[r * COLS + c];
      line += code === BRICK || code === 0 ? " " : CP437[code];
    }
    lines.push(line.trimEnd());
  }
  return lines.join("\n");
}
