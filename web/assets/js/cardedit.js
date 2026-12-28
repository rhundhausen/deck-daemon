// CARD_EDIT(): the card form under the first line of the list.
import * as scr from "./screen.js";
import { C, helpit, mouseKey, pad, read, strZ, zbox } from "./widgets.js";
import { flag, setFlag } from "./db.js";
import { pick, pickFlag } from "./support.js";

const COMMANDS = "Commands : [↑], [↓], [+], [-], [ENTER] or [ESC]";
const DOLLAR_INC = 0.5;

/** `mode` is "edit", "copy" or "add"; adding steps through every field in turn. */
export async function cardEdit(card, mode) {
  const text = (row, field, width, extra = {}) => ({
    row, col: 17, show: () => pad(card[field], extra.scroll ?? width),
    get: { width, value: () => card[field], set: (v) => { card[field] = v; }, ...extra },
  });
  const picker = (row, field, width, kind) => ({
    row, col: 17, show: () => pad(card[field], width), when: () => pick(kind, card, field),
  });
  const flagged = (row, at, name, letters) => ({
    row, col: 18, show: () => flag(card, at), when: () => pickFlag(name, card),
    keys: (k) => letters.includes(k) && (setFlag(card, at, k), true),
  });
  const price = (row, field) => ({
    row, col: 46, show: () => strZ(card[field], 6, 2),
    get: { type: "N", width: 6, decimals: 2, blankZero: true, value: () => card[field], set: (v) => { card[field] = v; } },
    keys: (k) => {
      if (k === "+" && card[field] <= 999.99 - DOLLAR_INC) card[field] += DOLLAR_INC;
      else if (k === "-" && card[field] >= DOLLAR_INC) card[field] -= DOLLAR_INC;
      else return false;
      return true;
    },
  });
  const items = [
    picker(8, "series", 4, "S"),
    { ...text(9, "card", 30), help: "Enter the card's NAME/DESCRIPTION" },
    picker(10, "color", 5, "C"),
    picker(11, "type", 20, "T"),
    { ...text(12, "cost", 10, { upper: true }), help: "Enter the card's CASTING COST" },
    picker(13, "artist", 20, "A"),
    { ...text(14, "desc", 240, { scroll: 38 }), help: "Enter the DESCRIPTION/FUNCTION/EXPLANATION" },
    flagged(15, 0, "rarity", "CUR"),
    flagged(16, 2, "tournament", "ORB"),
    flagged(17, 1, "condition", "MNLH"),
    {
      row: 18, col: 18, show: () => strZ(card.qty, 3), help: "Enter the NUMBER of cards you possess",
      get: { type: "N", width: 3, blankZero: true, value: () => card.qty, set: (v) => { card.qty = v; } },
      keys: (k) => {
        if (k === "+" && card.qty < 999) card.qty++;
        else if (k === "-" && card.qty > 0) card.qty--;
        else return false;
        return true;
      },
    },
    {
      row: 19, col: 18, show: () => (flag(card, 3) === "T" ? "Y" : "N"), when: () => pickFlag("trade", card),
      keys: (k) => (k === "Y" || k === "N") && (setFlag(card, 3, k === "Y" ? "T" : " "), true),
    },
    picker(20, "buyFrom", 15, "D"),
    { ...price(20, "buyPrice"), help: "Enter the PRICE you paid for the card (Zero if traded)" },
    picker(21, "soldTo", 15, "D"),
    { ...price(21, "soldPrice"), help: "Enter the PRICE you sold the card (Zero if traded)" },
  ];

  scr.setColor(C.MAIN);
  zbox(7, 1, 22, 56, C.BK1, true);
  [
    "Series ......", "Card ........", "Color .......", "Type ........", "Casting Cost.", "Artist ......",
    `Description .${" ".repeat(39)}→`,
    "Rarity ...... [ ] ..... C∙ommon, U∙ncommon or R∙are",
    "Tournament .. [ ] ..... O∙pen, R∙estricted or B∙anned",
    "Condition ... [ ] ..... M∙int, N∙ear, L∙ight, H∙eavy",
    "Quantity .... [   ] ▲ ▼ Blank if you NEED the card",
    "Trade? ...... [ ] ..... Is the card open for trade?",
    "From ........                 .... Price $        ▲ ▼",
    "Traded To ...                 .... Price $        ▲ ▼",
  ].forEach((line, i) => scr.say(8 + i, 3, line));
  const show = (item, color) => scr.say(item.row, item.col, item.show(), color);
  items.forEach((item) => show(item, C.SHOW));
  helpit(mode === "add" ? "" : COMMANDS);
  scr.say(22, 27, " Ok ", C.BUTT);

  // A click is [item, key]; the narrow zones come before the line they sit on.
  const zones = [
    [8, 3, 20, [0, "Enter"]], [9, 3, 46, [1, "Enter"]], [10, 3, 21, [2, "Enter"]], [11, 3, 36, [3, "Enter"]],
    [12, 3, 26, [4, "Enter"]], [13, 3, 36, [5, "Enter"]], [14, 3, 55, [6, "Enter"]],
    [15, 27, 33, [7, "C"]], [15, 36, 44, [7, "U"]], [15, 49, 53, [7, "R"]], [15, 3, 53, [7, "Enter"]],
    [16, 27, 31, [8, "O"]], [16, 34, 44, [8, "R"]], [16, 49, 55, [8, "B"]], [16, 3, 55, [8, "Enter"]],
    [17, 27, 31, [9, "M"]], [17, 34, 38, [9, "N"]], [17, 41, 46, [9, "L"]], [17, 49, 54, [9, "H"]],
    [17, 3, 54, [9, "Enter"]],
    [18, 23, 23, [10, "+"], true], [18, 25, 25, [10, "-"], true], [18, 3, 52, [10, "Enter"]],
    [19, 3, 53, [11, "Toggle"]], [20, 3, 31, [12, "Enter"]],
    [20, 53, 53, [13, "+"], true], [20, 55, 55, [13, "-"], true], [20, 39, 52, [13, "Enter"]],
    [21, 3, 31, [14, "Enter"]],
    [21, 53, 53, [15, "+"], true], [21, 55, 55, [15, "-"], true], [21, 39, 52, [15, "Enter"]],
    [22, 27, 30, [-1, "Done"]],
  ];

  let at = 0;
  for (;;) {
    let key = "Enter";
    if (mode !== "add") {
      show(items[at], C.BK2);
      key = await mouseKey(zones);
      if (Array.isArray(key)) {
        if (key[1] === "Done") return "Done";
        show(items[at], C.SHOW);
        [at, key] = key;
        show(items[at], C.BK2);
        if (key === "Toggle") key = flag(card, 3) === "T" ? "N" : "Y";
      }
    }
    const item = items[at];
    if (key === "Esc") return "Esc";
    if (key === "Enter") {
      if (item.help) helpit(item.help);
      const ended = item.when
        ? (await item.when()).key
        : await read([{ row: item.row, col: item.col, ...item.get }]);
      helpit(mode === "add" ? "" : COMMANDS);
      show(item, C.SHOW);
      if (mode === "add") {
        if (ended === "Esc") return "Esc";
        if (++at === items.length) return "Done";
      }
      continue;
    }
    if (item.keys?.(key)) continue;
    show(item, C.SHOW);
    if (key === "Up") at = (at + items.length - 1) % items.length;
    else if (key === "Down") at = (at + 1) % items.length;
    else if (key === "Home") at = 0;
    else if (key === "End") at = items.length - 1;
  }
}
