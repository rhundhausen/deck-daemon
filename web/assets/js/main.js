// Start-up: load the data, show the title and run the program. Quitting leaves
// the visitor at a DOS prompt that can start it again.
import * as scr from "./screen.js";
import { initInput, inkey, nextEvent, setTyping, sleep } from "./input.js";
import { setOptions } from "./widgets.js";
import { flush, openDatabases } from "./db.js";
import { backdrop, cardsScreen } from "./cards.js";

const $ = (id) => document.getElementById(id);

async function titleScreen() {
  const title = $("title");
  scr.setColor("N/N");
  scr.clear();
  await sleep(300);
  title.hidden = false;
  await nextEvent(5000);
  title.hidden = true;
  await sleep(300);
}

async function daemon(words) {
  setOptions(words);
  scr.setCursor(false);
  if (!words.includes("NOTITLE")) await titleScreen();
  await backdrop();
  await cardsScreen();
  flush();
}

/** COMMAND.COM, more or less. Resolves to the options typed after DAEMON. */
async function prompt() {
  scr.setColor("W/N");
  scr.clear();
  let row = 0;
  const line = (text = "") => {
    if (row === 24) {
      scr.clear();
      row = 0;
    }
    scr.say(row++, 0, text);
  };
  line("Type DAEMON to start Deck Daemon again.");
  line();
  setTyping(true);
  try {
    for (;;) {
      let text = "";
      const at = "C:\\DAEMON>";
      for (;;) {
        scr.say(row, 0, (at + text).padEnd(80));
        scr.moveCursor(row, at.length + text.length);
        scr.setCursor(true);
        const key = await inkey();
        if (key === "Enter") break;
        if (key === "Esc") text = "";
        else if (key === "BS") text = text.slice(0, -1);
        else if (key.length === 1 && text.length < 60) text += key;
      }
      line(at + text);
      const [command, ...words] = text.trim().toUpperCase().split(/\s+/);
      if (command === "DAEMON" || command === "DAEMON.EXE") return words;
      if (command === "CLS") {
        scr.clear();
        row = 0;
      } else if (command) {
        line("Bad command or file name");
        line();
      }
    }
  } finally {
    setTyping(false);
    scr.setCursor(false);
  }
}

async function start() {
  const response = await fetch($("dd-data").href);
  if (!response.ok) throw new Error(`databases: ${response.status}`);
  const shipped = await response.json();
  openDatabases(shipped);

  const mirror = $("mirror");
  let settle = 0;
  scr.initScreen($("screen"), Uint8Array.from(atob(shipped.font), (c) => c.charCodeAt(0)), () => {
    if (settle) return;
    settle = setTimeout(() => {
      settle = 0;
      const text = scr.screenText();
      if (mirror.textContent !== text) mirror.textContent = text;
    }, 150);
  });
  initInput($("screen"), $("keyboard"), $("keypad"));
  window.addEventListener("deck-daemon-unsaved", () => { $("unsaved").hidden = false; });
  window.addEventListener("pagehide", flush);
  // The Back button can revive an old copy of this page after the data was erased.
  window.addEventListener("pageshow", (e) => e.persisted && location.reload());
  document.addEventListener("visibilitychange", () => document.hidden && flush());

  let words = (new URLSearchParams(location.search).get("run") ?? "").toUpperCase().split(/\s+/);
  for (;;) {
    await daemon(words);
    words = await prompt();
  }
}

start().catch((error) => {
  console.error(error);
  $("problem").hidden = false;
});
