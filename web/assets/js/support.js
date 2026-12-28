// SUPPORT(): the colors, series, types, artists and dealers tables, plus the
// pick lists that CARD_EDIT() and the deck list open beside a field.
import * as scr from "./screen.js";
import { Browse, C, helpit, menu, mouseKey, pad, read, rule, wall, zbox } from "./widgets.js";
import { db, save, setFlag, supportFor } from "./db.js";

const USED_BY = { A: ["artist"], C: ["color"], D: ["buyFrom", "soldTo"], S: ["series"], T: ["type"] };
/** Widths of the card fields each table feeds. */
const CARD_WIDTH = { A: 20, C: 5, D: 15, T: 20 };
const TABLE_WIDTH = { A: 20, C: 15, D: 15, S: 15, T: 20 };

function rename(kind, before, after) {
  if (before === after || !before) return;
  const width = CARD_WIDTH[kind] ?? 4;
  const [from, to] = [before.slice(0, width).trimEnd(), after.slice(0, width).trimEnd()];
  for (const card of db.cards) {
    for (const field of USED_BY[kind]) if (card[field] === from) card[field] = to;
  }
}

/** Edit one table row in place. Returns false if it was abandoned. */
async function editRow(kind, record, row, col) {
  const name = record.name;
  const short = record.short;
  const gets = [{
    row, col, width: TABLE_WIDTH[kind], value: () => record.name, set: (v) => { record.name = v; },
  }];
  if (kind === "S") {
    gets.push({ row, col: 71, width: 4, value: () => record.short, set: (v) => { record.short = v; } });
  }
  if ((await read(gets)) === "Esc") {
    Object.assign(record, { name, short });
    return false;
  }
  if (kind === "S") rename("S", short, record.short);
  else rename(kind, name, record.name);
  return true;
}

async function addRow(kind, browse, col) {
  browse.r2--;
  browse.goBottom();
  browse.lite = false;
  browse.draw();
  browse.lite = true;
  const row = browse.r1 + Math.min(browse.list().length, browse.height);
  if (kind === "S") scr.say(row, 69, "∙");
  const record = { kind, short: "", name: "" };
  if ((await editRow(kind, record, row, col)) && record.name) {
    db.support.push(record);
    save();
  }
  browse.r2++;
  return browse.list().indexOf(record);
}

/** Maintain one table from the Support menu. */
export async function maintain(kind) {
  const saved = scr.saveScreen();
  const wide = { S: 76, A: 74, T: 74 }[kind] ?? 69;
  scr.setColor(C.ALT);
  zbox(2, 51, 21, wide, C.BK2, false);
  scr.say(19, 52, rule(wide - 52));
  const [bar, zones, format] = kind === "S"
    ? ["↑ ∙ ↓ ∙Add ∙ Edit ∙ Quit", [[52, 52, "Up"], [56, 56, "Down"], [59, 61, "A"], [65, 68, "E"], [72, 75, "Q"]],
      (s) => ` ${pad(s.name, 15)} ∙ ${pad(s.short, 4)} `]
    : wide === 74
      ? [" ↑ ∙ ↓ ∙Add∙Edit∙Quit ", [[53, 53, "Up"], [57, 57, "Down"], [60, 62, "A"], [64, 67, "E"], [69, 72, "Q"]],
        (s) => ` ${s.name}`]
      : ["↑∙↓∙Add∙Edit∙Quit", [[52, 52, "Up"], [54, 54, "Down"], [56, 58, "A"], [60, 63, "E"], [65, 68, "Q"]],
        (s) => ` ${s.name}`];
  scr.say(20, 52, bar);
  helpit("Commands : [A]dd, [E]dit, [ESC] Returns");
  const rows = () => supportFor(kind).filter((s) => s.name);
  const browse = new Browse(3, 52, 18, wide - 1, rows, format);
  const clicks = zones.map(([c1, c2, key]) => [20, c1, c2, key, key === "Up" || key === "Down"]);
  for (;;) {
    browse.draw();
    let key = await mouseKey(clicks, browse.area);
    if (key === "Click") key = browse.click() ? "Enter" : "";
    if (key === "Esc" || key === "Q") break;
    if ((key === "E" || key === "Enter") && browse.current) {
      browse.dim();
      const record = browse.current;
      await editRow(kind, record, browse.r1 + browse.row, 53);
      save();
      const at = rows().indexOf(record);
      if (at >= 0) browse.goTo(at);
    } else if (key === "A" || key === "Ins") {
      browse.goTo(Math.max(0, await addRow(kind, browse, 53)));
    } else {
      browse.navigate(key);
    }
  }
  scr.restoreScreen(saved);
}

const PICK = {
  A: { title: "  Select the ARTIST  ", col: 55, help: "Select the card's ARTIST", none: "**** No Artist *****" },
  S: { title: "Select the SERIES", col: 60, help: "Select the SERIES of this card" },
  C: { title: " Select the COLOR ", col: 60, help: "Select the COLOR of this card" },
  T: { title: " Select the TYPE ", col: 57, help: "Select the TYPE of this card" },
  D: { title: "  Select DEALER  ", col: 60, none: "** No Dealer **" },
};

/** Pick a table entry for a card field. Resolves to the key that closed the list. */
export async function pick(kind, card, field) {
  const saved = scr.saveScreen();
  const before = scr.getColor();
  const spec = PICK[kind];
  const wide = kind === "A" || kind === "T";
  scr.setColor(C.MAIN);
  if (wide) {
    // The wide lists overlap the form, so the form's right edge moves in.
    wall(7, 52, 23, 57);
    scr.clear(8, 50, 22, 51);
    scr.say(7, 52, "▀", C.BK1);
    scr.setColor(C.SHAD);
    scr.clear(8, 52, 22, 52);
    scr.say(23, 52, "▄", C.BK1);
    scr.setColor(C.MAIN);
    zbox(8, 54, 21, 77, C.BK1, true);
    scr.say(10, 55, rule(22));
  } else {
    zbox(8, 59, 21, 77, C.BK1, true);
    scr.say(10, 60, rule(17));
  }
  const left = wide ? 55 : 60;
  const editable = kind === "A" || kind === "D";
  const bottom = editable ? 18 : 20;
  scr.say(9, spec.col, spec.title);
  scr.say(11, 77, "↑");
  scr.say(bottom, 77, "↓");
  if (editable) {
    scr.say(19, left, rule(kind === "A" ? 21 : 17));
    scr.say(20, left, kind === "A" ? "   [A]dd or [E]dit   " : " [A]dd or [E]dit ");
  }
  helpit(spec.help ?? `Select the DEALER you ${field === "buyFrom" ? "bought or traded this card from" : "sold or traded this card to"}`);

  const blank = { kind, short: "", name: "" };
  const rows = () => {
    const list = supportFor(kind).filter((s) => s.name);
    return spec.none ? [blank, ...list] : list;
  };
  const browse = new Browse(11, left, bottom, 76, rows, (s) => ` ${s.name || spec.none}`);
  const value = (s) => (kind === "S" ? s.short : s.name.slice(0, CARD_WIDTH[kind]).trimEnd());
  if (card[field]) {
    const at = rows().findIndex((s) => value(s) === card[field]);
    if (at >= 0) browse.goTo(at);
  }
  const zones = [[11, 77, 77, "Up", true], [bottom, 77, 77, "Down", true]];
  if (kind === "A") zones.push([20, 58, 62, "A"], [20, 67, 72, "E"]);
  if (kind === "D") zones.push([20, 61, 65, "A"], [20, 70, 75, "E"]);

  let key;
  for (;;) {
    browse.draw();
    key = await mouseKey(zones, browse.area);
    if (key === "Click") key = browse.click() ? "Enter" : "";
    if (key === "Esc") break;
    if (key === "Enter") {
      if (browse.current) card[field] = value(browse.current);
      break;
    }
    if (editable && key === "E" && browse.current?.name) {
      browse.dim();
      await editRow(kind, browse.current, browse.r1 + browse.row, left + 1);
      save();
    } else if (editable && (key === "A" || key === "Ins")) {
      browse.goTo(Math.max(0, await addRow(kind, browse, left + 1)));
    } else {
      browse.navigate(key);
    }
  }
  scr.setColor(before);
  scr.restoreScreen(saved);
  return { key };
}

const CHOICES = {
  condition: { at: 1, bottom: 16, right: 77, title: " Select CONDITION", help: "Select the CONDITION of this card",
    items: [" [ ] None        ", " [M] Mint        ", " [N] Near Mint   ", " [L] Light Use   ", " [H] Heavy Use   "] },
  trade: { at: 3, bottom: 13, right: 77, title: " Open for Trade? ", help: "Select YES or NO",
    items: [" [N]ot for Trade ", " [Y]es, Trade It "] },
  rarity: { at: 0, bottom: 15, right: 77, title: "  Select RARITY  ", help: "Select the card's RARITY/COMMONALITY",
    items: [" [ ] None        ", " [C] Common      ", " [U] Uncommon    ", " [R] Rare        "] },
  tournament: { at: 2, bottom: 14, right: 76, title: "Tournament Class", help: "Select the card's TOURNAMENT PLAYABILITY CLASS",
    items: [" [O] Open       ", " [R] Restricted ", " [B] Banned     "] },
};

/** Pick one of the card's flags from a short list. */
export async function pickFlag(name, card) {
  const saved = scr.saveScreen();
  const before = scr.getColor();
  const spec = CHOICES[name];
  scr.setColor(C.MAIN);
  zbox(8, 59, spec.bottom, spec.right, C.BK1, true);
  scr.say(9, 60, spec.title);
  scr.say(10, 60, rule(spec.title.length));
  helpit(spec.help);
  const choice = await menu(spec.items.map((text, i) => [11 + i, 60, text]));
  if (choice) {
    const letter = spec.items[choice - 1][2];
    setFlag(card, spec.at, name === "trade" ? (choice === 2 ? "T" : " ") : letter);
  }
  scr.setColor(before);
  scr.restoreScreen(saved);
  return { key: choice ? "Enter" : "Esc" };
}

const DECK_TYPES = ["Open Deck", "Tournament", "Sideboard", "Grand Melee"];

/** Pick the type of a deck. */
export async function pickDeckType(deck, row) {
  const saved = scr.saveScreen();
  const before = scr.getColor();
  scr.say(row, 30, pad(deck.type, 12), C.BK2);
  scr.setColor(C.ALT);
  zbox(9, 47, 16, 66, C.BK2, false);
  scr.say(10, 48, " Select DECK TYPE ");
  scr.say(11, 48, rule(18));
  helpit("Select the TYPE of this DECK");
  const start = DECK_TYPES.findIndex((t) => t.toUpperCase() === deck.type.toUpperCase()) + 1;
  const choice = await menu(DECK_TYPES.map((t, i) => [12 + i, 48, pad(`   ${t}`, 18)]), start || 1);
  if (choice) deck.type = DECK_TYPES[choice - 1];
  scr.setColor(before);
  scr.restoreScreen(saved);
  return { key: choice ? "Enter" : "Esc" };
}

