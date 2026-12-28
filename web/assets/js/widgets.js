// The Clipper and dCLIP pieces the program is built from: ZBOX, HELPIT, PAUSE,
// MENU TO, ACHOICE(), TBROWSE and READ.
import * as scr from "./screen.js";
import * as input from "./input.js";

export const pad = (text, width) => String(text).slice(0, width).padEnd(width);
/** STR(value, width, decimals) */
export const str = (value, width, decimals = 0) => {
  const text = value.toFixed(decimals);
  return text.length > width ? "*".repeat(width) : text.padStart(width);
};
/** TRANSFORM(value, "@Z ..."): zero prints as blanks. */
export const strZ = (value, width, decimals = 0) =>
  value === 0 ? " ".repeat(width) : str(value, width, decimals);
export const noComma = (name) => {
  const at = name.indexOf(",");
  return at > 0 ? `${name.slice(at + 1).trim()} ${name.slice(0, at)}`.trim() : name.trim();
};
export const rule = (n) => "─".repeat(n);

const COLOR = {
  ALT: "W+/B,W+/N,,,GR+/B", BK1: "B+/N", BK2: "W+/N", BK3: "B/N", BUTT: "N/W",
  CRD1: "N/N*", CRD2: "GR+/N*", CRD3: "W+/N*", CRD4: "W+/R", CRD5: "BG/N*",
  MAIN: "N/W*,W+/N,,,B+/W*", SHAD: "W/N", SHOW: "B+/W*", TALK: "W/B", TRIV: "GR+/B", WARN: "W+/R",
};
const MONO = {
  ALT: "W/N,N/W,,,W/N", BK1: "W/N", BK2: "W/N", BK3: "N/W", BUTT: "W/N",
  CRD1: "W/N", CRD2: "W/N", CRD3: "W/N", CRD4: "W/N", CRD5: "W/N",
  MAIN: "N/W,W/N,,,N/W", SHAD: "W/N", SHOW: "N/W,W/N", TALK: "W/N", TRIV: "W/N,N/W", WARN: "N/W,W/N",
};
export const C = { ...COLOR };
export const options = { color: true, buttons: true, inventory: false };

export function setOptions(words) {
  options.color = !words.includes("BW");
  options.buttons = !words.includes("NOBUTTONS");
  options.inventory = words.includes("INVENTORY");
  Object.assign(C, options.color ? COLOR : MONO);
}

export const wall = (r1, c1, r2, c2) => scr.wall(r1, c1, r2, c2, options.color ? 9 : 0);

/** ZBOX(): with a border it casts a shadow, otherwise it gets a single line frame. */
export function zbox(r1, c1, r2, c2, color, border) {
  const before = scr.getColor();
  if (options.color && border) {
    scr.clear(r1, c1, r2, c2);
    scr.say(r1, c2 + 1, "▀", color);
    scr.setColor(C.SHAD);
    scr.clear(r1 + 1, c2 + 1, r2 + 1, c2 + 1);
    scr.say(r2 + 1, c1 + 1, "▄".repeat(c2 - c1 + 1), color);
  } else if (options.color) {
    scr.clear(r1, c1 - 1, r2, c2 + 1);
    scr.frame(r1, c1, r2, c2, scr.SINGLE);
  } else {
    scr.clear(r1, c1, r2, c2);
  }
  scr.setColor(before);
}

export function helpit(message) {
  scr.say(24, 0, " ".repeat(61), C.MAIN);
  scr.say(24, 1, message, C.SHOW);
}

/** ZWARN() mode 3: a question across the bottom line. */
export async function askBottom(message) {
  const before = scr.getColor();
  scr.setColor(C.WARN);
  scr.clear(24, 0, 24, 79);
  const col = Math.floor(40 - message.length / 2);
  scr.say(24, col, message);
  scr.moveCursor(24, col + message.length);
  scr.setCursor(true);
  const key = await input.inkey();
  scr.setCursor(false);
  scr.setColor(before);
  return key;
}

/** ZWARN() mode 1 or 2: a "Please Wait" box, shown just long enough to read. */
export async function waitBox(row, message, border = false) {
  const before = scr.getColor();
  const half = Math.floor(message.length / 2);
  scr.setColor(border ? C.MAIN : C.ALT);
  zbox(row - 1, 38 - half, row + 1, 42 + half, border ? C.BK1 : C.BK2, border);
  scr.say(row, 40 - half, message);
  await input.sleep(500);
  scr.setColor(before);
}

/**
 * MOUSEKEY(): wait for a key or for a click on one of `zones` ([row, c1, c2, key, repeat]).
 * `rows` ({ r1, r2, c1, c2 }) is the browse area; a click there returns "Click" or
 * "RightClick" and sets `picked` to the line. Letters come back in upper case.
 */
export let picked = 0;
export async function mouseKey(zones = [], rows = null, right = false) {
  input.showPointer(true);
  try {
    for (;;) {
      const e = await input.nextEvent();
      if (!e) continue;
      if (e.key) return e.key.length === 1 ? e.key.toUpperCase() : e.key;
      const inRows = rows && e.row >= rows.r1 && e.row <= rows.r2 && e.col >= rows.c1 && e.col <= rows.c2;
      if (e.button === 2) {
        if (right && inRows && !e.repeat) {
          picked = e.row - rows.r1;
          return "RightClick";
        }
        continue;
      }
      const zone = zones.find(([row, c1, c2]) => e.row === row && e.col >= c1 && e.col <= c2);
      if (zone && (!e.repeat || zone[4])) return zone[3];
      if (e.repeat) continue;
      if (inRows) {
        picked = e.row - rows.r1;
        return "Click";
      }
      input.beepShort();
    }
  } finally {
    input.showPointer(false);
  }
}

/** PAUSE(): an Ok button that any key also answers. */
export async function pause(row, col) {
  scr.say(row, col, " Ok ", C.BUTT);
  scr.setCursor(false);
  input.showPointer(true);
  for (;;) {
    const e = await input.nextEvent();
    if (e?.key || (e?.click && !e.repeat && e.row === row && e.col >= col && e.col <= col + 3)) {
      input.showPointer(false);
      return e.key ?? "Enter";
    }
  }
}

/** A red or blue message box with an Ok button, as DECK_WARN() draws them. */
export async function message(r1, c1, r2, c2, textCol, text, okCol, warn = true) {
  const saved = scr.saveScreen();
  const before = scr.getColor();
  if (warn) input.beepLong();
  scr.setColor(warn ? C.WARN : C.ALT);
  zbox(r1, c1, r2, c2, C.BK2, false);
  scr.say(r1 + 2, textCol, text);
  await pause(r1 + 4, okCol);
  scr.setColor(before);
  scr.restoreScreen(saved);
}

/** @ PROMPT ... MENU TO: items are [row, col, text]. Returns 0 for Esc. */
export async function menu(items, start = 1) {
  const { std, enh } = scr.getColor();
  let at = Math.max(0, start - 1);
  for (;;) {
    items.forEach(([row, col, text], i) => scr.sayAttr(row, col, text, i === at ? enh : std));
    const key = await mouseKey(items.map(([row, col, text], i) => [row, col, col + text.length - 1, i]));
    if (typeof key === "number") {
      at = key;
      items.forEach(([row, col, text], i) => scr.sayAttr(row, col, text, i === at ? enh : std));
      return at + 1;
    }
    if (key === "Esc") return 0;
    if (key === "Enter" || key === "PgUp" || key === "PgDn") return at + 1;
    if (key === "Down" || key === "Right") at = (at + 1) % items.length;
    else if (key === "Up" || key === "Left") at = (at + items.length - 1) % items.length;
    else if (key === "Home") at = 0;
    else if (key === "End") at = items.length - 1;
    else {
      const hit = items.findIndex(([, , text]) => text.trim().replace(/^\[/, "")[0]?.toUpperCase() === key);
      if (hit >= 0) {
        items.forEach(([row, col, text], i) => scr.sayAttr(row, col, text, i === hit ? enh : std));
        return hit + 1;
      }
    }
  }
}

/** Ask Y or N, with buttons at the two given columns. Anything but Y means no. */
export async function yesNo(row, yes, no) {
  scr.say(row, yes, " Y ", C.BUTT);
  scr.say(row, no, " N ", C.BUTT);
  return (await mouseKey([[row, yes, yes + 2, "Y"], [row, no, no + 2, "N"]])) === "Y";
}

/** TBROWSE over an array: `list` returns the records, `format` a line of text. */
export class Browse {
  constructor(r1, c1, r2, c2, list, format) {
    Object.assign(this, { r1, c1, r2, c2, list, format, top: 0, row: 0, lite: true });
    this.colors = scr.getColor();
  }
  get height() { return this.r2 - this.r1 + 1; }
  get index() { return this.top + this.row; }
  get current() { return this.list()[this.index]; }
  get area() { return { r1: this.r1, r2: this.r2, c1: this.c1, c2: this.c2 }; }

  draw() {
    const list = this.list();
    this.top = Math.max(0, Math.min(this.top, list.length - 1));
    this.row = Math.max(0, Math.min(this.row, this.height - 1, list.length - 1 - this.top));
    const width = this.c2 - this.c1 + 1;
    for (let i = 0; i < this.height; i++) {
      const record = list[this.top + i];
      const lit = this.lite && i === this.row && record;
      scr.sayAttr(this.r1 + i, this.c1, pad(record ? this.format(record) : "", width),
        lit ? this.colors.enh : this.colors.std);
    }
  }
  /** Redraw without the highlight, as the program does before opening a window. */
  dim() {
    this.lite = false;
    this.draw();
    this.lite = true;
  }
  goTop() { this.top = this.row = 0; }
  goBottom() {
    const n = this.list().length;
    this.top = Math.max(0, n - this.height);
    this.row = Math.max(0, n - 1 - this.top);
  }
  /** Make a record current, keeping the highlight on the same line if possible. */
  goTo(index) {
    this.top = Math.max(0, index - this.row);
    this.row = index - this.top;
  }
  navigate(key) {
    const n = this.list().length;
    if (key === "Home") this.goTop();
    else if (key === "End") this.goBottom();
    else if (key === "Down") {
      if (this.index < n - 1) this.row < this.height - 1 ? this.row++ : this.top++;
    } else if (key === "Up") {
      if (this.index > 0) this.row > 0 ? this.row-- : this.top--;
    } else if (key === "PgDn") {
      const top = Math.min(this.top + this.height, Math.max(0, n - this.height));
      if (top <= this.top) this.goBottom();
      else this.top = top;
    } else if (key === "PgUp") {
      if (this.top === 0) this.row = 0;
      else this.top = Math.max(0, this.top - this.height);
    } else return false;
    return true;
  }
  /** Handle a click: true if it landed on the line that was already current. */
  click() {
    if (this.top + picked >= this.list().length) return false;
    const same = picked === this.row;
    this.row = picked;
    return same;
  }
}

/** The scroll buttons along the bottom of a list, as [col, label, key]. */
export function buttonBar(row, buttons) {
  for (const [col, label] of buttons) scr.say(row, col, label, C.BUTT);
  return buttons.map(([col, label, key]) =>
    [row, col, col + label.length - 1, key, ["Up", "Down", "PgUp", "PgDn", "D"].includes(key)]);
}

/*
 * READ. Each get is { row, col, width, value, set } plus optional:
 *   type "C" (default) or "N", decimals, blankZero, upper, scroll (visible width),
 *   mask ("(###) ###-####", stores only the # characters),
 *   when() replaces editing with a picker and returns the key that closed it,
 *   after() runs once the field is stored.
 * Returns the key that ended the read. Esc drops the edit in the current field only.
 */
export async function read(gets) {
  const colors = scr.getColor();
  const shown = (g, text) => {
    if (g.mask) {
      let i = 0;
      return g.mask.replace(/#/g, () => text[i++] ?? " ");
    }
    return text;
  };
  const initial = (g) => g.type === "N"
    ? (g.blankZero ? strZ : str)(g.value(), g.width, g.decimals)
    : pad(g.value(), g.width);
  const show = (g, text, attr, from = 0) =>
    scr.sayAttr(g.row, g.col, shown(g, text).slice(from, from + (g.scroll ?? Infinity)), attr);

  gets.forEach((g) => show(g, initial(g), colors.uns));
  scr.setCursor(true);
  input.setTyping(true);
  let at = 0;
  let result = "Enter";
  while (at >= 0 && at < gets.length) {
    const g = gets[at];
    show(g, initial(g), colors.enh);
    const exit = g.when ? await g.when() : await edit(g);
    scr.setCursor(true);
    await g.after?.();
    show(g, initial(g), colors.uns);
    result = exit.key;
    if (exit.goto !== undefined) at = exit.goto;
    else if (exit.key === "Esc" || exit.key === "PgDn" || exit.key === "PgUp") break;
    else if (exit.key === "Up") at = Math.max(0, at - 1);
    else if (exit.key === "Down") at = Math.min(gets.length - 1, at + 1);
    else at++;
  }
  scr.setCursor(false);
  input.setTyping(false);
  return result;

  async function edit(g) {
    let text = initial(g);
    let pos = 0;
    let fresh = true;
    let insert = false;
    const numeric = g.type === "N";
    const visible = g.scroll ?? g.width;
    const store = () => {
      if (numeric) g.set(Math.min(Number.parseFloat(text) || 0, 10 ** (g.width - (g.decimals ? g.decimals + 1 : 0)) - 10 ** -(g.decimals ?? 0)));
      else g.set(text.trimEnd());
    };
    for (;;) {
      const from = Math.max(0, pos - visible + 1);
      show(g, numeric && !fresh ? text.padStart(g.width) : text, colors.enh, from);
      let column = pos - from;
      if (g.mask) column = [...g.mask].flatMap((c, i) => (c === "#" ? [i] : []))[Math.min(pos, g.width - 1)];
      if (numeric) column = fresh ? 0 : g.width - 1;
      scr.moveCursor(g.row, g.col + column);
      input.showPointer(true);
      const e = await input.nextEvent();
      input.showPointer(false);
      if (e.click) {
        const goto = gets.findIndex((o) => e.row === o.row && e.col >= o.col && e.col < o.col + (o.scroll ?? o.mask?.length ?? o.width));
        if (goto >= 0 && goto !== at && !e.repeat) {
          store();
          return { key: "Enter", goto };
        }
        continue;
      }
      const key = e.key;
      if (key === "Esc") return { key };
      if (["Enter", "Up", "Down", "PgUp", "PgDn", "Tab"].includes(key)) {
        store();
        return { key: key === "Tab" ? "Enter" : key };
      }
      if (numeric) {
        if (key === "BS" || key === "Del") text = fresh ? "" : text.slice(0, -1);
        else if (/^[0-9]$/.test(key) || (key === "." && g.decimals)) {
          const next = (fresh ? "" : text) + key;
          const [whole, part, extra] = next.split(".");
          if (extra !== undefined || part?.length > g.decimals ||
              whole.length > g.width - (g.decimals ? g.decimals + 1 : 0)) continue;
          text = next;
          // Like Clipper with CONFIRM off, a full field moves on by itself.
          if (g.decimals ? part?.length === g.decimals : whole.length === g.width) {
            store();
            return { key: "Enter" };
          }
        } else continue;
        fresh = false;
        continue;
      }
      if (key === "Left") pos = Math.max(0, pos - 1);
      else if (key === "Right") pos = Math.min(g.width - 1, pos + 1);
      else if (key === "Home") pos = 0;
      else if (key === "End") pos = Math.min(g.width - 1, text.trimEnd().length);
      else if (key === "Ins") insert = !insert;
      else if (key === "Del") text = pad(text.slice(0, pos) + text.slice(pos + 1), g.width);
      else if (key === "BS") {
        if (pos > 0) {
          text = pad(text.slice(0, pos - 1) + text.slice(pos), g.width);
          pos--;
        }
      } else if (key.length === 1) {
        if (g.mask && !/[0-9 ]/.test(key)) continue;
        const ch = g.upper ? key.toUpperCase() : key;
        text = pad(text.slice(0, pos) + ch + text.slice(pos + (insert ? 0 : 1)), g.width);
        if (pos === g.width - 1) {
          store();
          return { key: "Enter" };
        }
        pos++;
      }
    }
  }
}
