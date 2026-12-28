// Keyboard, mouse, touch and speaker. Keys arrive as single characters or names.
import { COLS, ROWS, inCharset, setPointer } from "./screen.js";

const NAMED = {
  ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right",
  PageUp: "PgUp", PageDown: "PgDn", Home: "Home", End: "End", Enter: "Enter",
  Escape: "Esc", Tab: "Tab", Insert: "Ins", Delete: "Del", Backspace: "BS",
};

const queue = [];
let wake = null;
let last = "";
let cell = null;
let showing = false;
let typing = false;
let audio = null;

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
export const lastKey = () => last;
export const pushKey = (key) => push({ key });
/** KEYBOARD: put a key at the front of the buffer. */
export const stuffKey = (key) => queue.unshift({ key });
export const clearKeys = () => { queue.length = 0; };
/** Tell touch devices that the program is waiting for text. */
export const setTyping = (on) => { typing = on; };

function push(event) {
  queue.push(event);
  if (wake) wake();
}

/** Next key or click. Resolves to null if nothing arrives within `timeout` ms. */
export async function nextEvent(timeout) {
  if (!queue.length) {
    await new Promise((done) => {
      const timer = timeout === undefined ? 0 : setTimeout(done, timeout);
      wake = () => {
        clearTimeout(timer);
        done();
      };
    });
    wake = null;
  }
  const event = queue.shift() ?? null;
  if (event?.key) last = event.key;
  return event;
}

/** INKEY(): wait for a key and ignore the mouse. */
export async function inkey() {
  for (;;) {
    const event = await nextEvent();
    if (event?.key) return event.key;
  }
}

/** TONE(frequency, ticks), where a tick is 1/18 of a second. */
export function tone(frequency, ticks) {
  if (!audio || audio.state !== "running") return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "square";
  osc.frequency.value = frequency;
  gain.gain.value = 0.04;
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + ticks / 18.2);
}
export const beepShort = () => tone(1500, 1);
export const beepLong = () => tone(900, 2);

function unlockAudio() {
  const Context = window.AudioContext;
  if (!audio && Context) audio = new Context();
  if (audio?.state === "suspended") audio.resume().catch(() => {});
}

export function showPointer(on) {
  showing = on;
  setPointer(on ? cell : null);
}

export function initInput(canvas, keyboard, keypad) {
  const locate = (e) => {
    const box = canvas.getBoundingClientRect();
    const col = Math.floor(((e.clientX - box.left) / box.width) * COLS);
    const row = Math.floor(((e.clientY - box.top) / box.height) * ROWS);
    return { row: Math.min(ROWS - 1, Math.max(0, row)), col: Math.min(COLS - 1, Math.max(0, col)) };
  };

  window.addEventListener("keydown", (e) => {
    unlockAudio();
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.target.closest?.("a, button")) return;
    if (e.key === "Tab" && e.shiftKey) return;
    const key = NAMED[e.key] ?? (e.key.length === 1 && inCharset(e.key) ? e.key : null);
    if (!key) return;
    e.preventDefault();
    push({ key });
  });

  // On-screen keyboards often report only the text they insert. The field always
  // holds one space so that a backspace has something to delete.
  keyboard.value = " ";
  keyboard.addEventListener("input", (e) => {
    if (e.isComposing) return;
    if (e.inputType.startsWith("delete")) push({ key: "BS" });
    else for (const ch of e.data ?? "") if (inCharset(ch)) push({ key: ch });
    keyboard.value = " ";
  });
  keyboard.addEventListener("compositionend", (e) => {
    for (const ch of e.data) if (inCharset(ch)) push({ key: ch });
    keyboard.value = " ";
  });

  let held = 0;
  const release = () => {
    clearInterval(held);
    held = 0;
  };
  canvas.addEventListener("pointerdown", (e) => {
    unlockAudio();
    e.preventDefault();
    document.activeElement?.blur();
    release();
    cell = locate(e);
    if (e.button !== 0 && e.button !== 2) return;
    const button = e.button === 2 ? 2 : 1;
    push({ click: true, button, ...cell });
    // Holding the button repeats, but only on controls that ask for it.
    let ticks = 0;
    held = setInterval(() => {
      if (++ticks > 1 && !queue.length) push({ click: true, repeat: true, button, ...cell });
    }, 150);
  });
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("blur", release);
  canvas.addEventListener("click", () => {
    if (typing && matchMedia("(pointer: coarse)").matches) keyboard.focus();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    cell = locate(e);
    if (showing) setPointer(cell);
  });
  canvas.addEventListener("pointerleave", () => {
    cell = null;
    setPointer(null);
  });
  let wheel = 0;
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    wheel += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    const lines = Math.trunc(wheel / 32);
    wheel -= lines * 32;
    for (let i = 0; i < Math.min(9, Math.abs(lines)); i++) push({ key: lines > 0 ? "Down" : "Up" });
  }, { passive: false });

  keypad.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    unlockAudio();
    if (button.dataset.key) {
      push({ key: button.dataset.key });
      button.blur();
    } else {
      keyboard.focus();
    }
  });
}
