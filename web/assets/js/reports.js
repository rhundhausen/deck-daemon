// The Print menu: listings to the browser's printer, a text file or the screen.
import * as scr from "./screen.js";
import { sleep } from "./input.js";
import { Browse, C, buttonBar, menu, mouseKey, noComma, pad, read, rule, str, zbox } from "./widgets.js";
import { cardsBy, db, deckLinks, decksByName, flag, seriesName, supportFor } from "./db.js";

const RARITY = { R: "Rare", U: "Uncommon" };
export const today = () => {
  const d = new Date();
  return [d.getMonth() + 1, d.getDate(), d.getFullYear() % 100].map((n) => String(n).padStart(2, "0")).join("/");
};

/** ADJUST(): ask where the listing goes. Resolves to null when cancelled. */
async function destination() {
  scr.setColor(C.ALT);
  zbox(17, 12, 21, 67, C.BK2, false);
  scr.say(18, 13, "    Where would you like me to print this listing?    ");
  scr.say(19, 13, rule(54));
  const where = await menu([[20, 21, " Printer "], [20, 32, " File "], [20, 40, " Screen "], [20, 50, " Cancel "]]);
  if (where === 1) {
    scr.clear(18, 13, 20, 66);
    scr.say(18, 24, "Please select the printer port :");
    scr.say(19, 13, rule(54));
    const ports = ["LPT1", "LPT2", "LPT3", "LPT4", "COM1", "COM2", "Cancel"];
    const port = await menu(ports.map((name, i) => [20, 15 + i * 7, ` ${name} `]));
    if (!port || port === 7) return null;
    scr.clear(18, 13, 20, 66);
    scr.say(19, 21, "Please Wait : Printing in Progress ...");
    await sleep(400);
    return { kind: "printer" };
  }
  if (where === 2) {
    scr.clear(18, 13, 20, 66);
    scr.say(18, 19, "Please enter the name of the ASCII file :");
    scr.say(19, 13, rule(54));
    scr.say(20, 20, "Filename");
    let name = "";
    const key = await read([{ row: 20, col: 29, width: 30, upper: true, value: () => name, set: (v) => { name = v.trim(); } }]);
    name = name.replace(/[\\/:*?"<>|]/g, "_");
    if (key === "Esc" || !name) return null;
    scr.clear(18, 13, 20, 66);
    scr.say(19, 18, "Please Wait : Generating ASCII Text File ...");
    await sleep(400);
    return { kind: "file", name: name.includes(".") ? name : `${name}.TXT` };
  }
  if (where === 3) {
    scr.clear(18, 13, 20, 66);
    scr.say(19, 19, "Please Wait : Generating Screen Preview ...");
    await sleep(400);
    return { kind: "screen" };
  }
  return null;
}

/** Collects lines and starts a page with HEADING() whenever one is due. */
class Listing {
  constructor(screen, title, subtitle = "") {
    Object.assign(this, { screen, title, subtitle, page: 0, used: 0, lines: [] });
    this.margin = screen ? "" : "  ";
  }
  add(text = "") {
    this.lines.push(this.margin + text);
    this.used++;
  }
  raw(...lines) { this.lines.push(...lines); }
  /** Begin a page if needed; true when the line about to be added is the first on it. */
  open() {
    if (this.used) return false;
    this.heading();
    this.used = 11;
    return true;
  }
  close() {
    if (this.used > 50) {
      this.raw(this.screen ? "" : "\f");
      this.used = 0;
    }
  }
  center(text) { this.raw("", " ".repeat(Math.max(0, Math.floor((this.screen ? 38 : 40) - text.length / 2))) + text); }
  heading() {
    this.page++;
    const heading = db.info.heading;
    const half = heading.length / 2;
    const gap = (n) => " ".repeat(Math.max(0, Math.floor(n - half)));
    const middle = this.screen ? 38 : 40;
    const line = this.screen ? rule(75) : `  ${"-".repeat(76)}`;
    const banner = this.screen ? [
      line,
      " ┌┬─┬┐  ┌┬──┬┐ ┌┬──┬┐ ┌┐  ┌┐    ┌┬─┬┐  ┌┬──┬┐ ┌┬──┬┐ ┌┬┐ ┌┬┐ ┌┬──┬┐ ┌┬┐ ┌┐ ",
      " ││ └┼┐ ││  └┘ ││  └┘ ││ ┌┼┘    ││ └┼┐ ││  ││ ││  └┘ ││└┬┘││ ││  ││ │├┼┐││ ",
      " ││  ││ │├─┤   ││     │├─┼┤     ││  ││ │├──┼┤ │├─┤   ││ ┴ ││ ││  ││ ││└┼┤│ ",
      " ││ ┌┼┘ ││  ┌┐ ││  ┌┐ ││ └┼┐    ││ ┌┼┘ ││  ││ ││  ┌┐ ││   ││ ││  ││ ││ └┤│ ",
      " └┴─┴┘  └┴──┴┘ └┴──┴┘ └┘  └┘    └┴─┴┘  └┘  └┘ └┴──┴┘ └┘   └┘ └┴──┴┘ └┘  └┘ ",
    ] : [
      "      /////  ///// ///// //  //     /////  ////// ///// ///  /// ///// //   //",
      "     //  // //    //    // //      //  // //  // //    // // // // // //// // ",
      "    //  // ////  //    ///        //  // ////// ////  // // // // // // ////  ",
      "   //  // //    //    // //      //  // //  // //    //    // // // //   //   ",
      "  /////  ///// ///// //   //    /////  //  // ///// //    // ///// //   //    ",
    ];
    this.raw(...banner, "",
      `${this.screen ? " " : "  "}Date : ${today()}${gap(this.screen ? 22 : 23)}${heading}${gap(this.screen ? 27.5 : 29)}Page :${str(this.page, 3)}`,
      "", " ".repeat(Math.max(0, Math.floor(middle - this.title.length / 2))) + this.title);
    if (this.subtitle) this.raw("", " ".repeat(Math.max(0, Math.floor(middle - this.subtitle.length / 2))) + this.subtitle);
    this.raw(line, "");
  }
}

const rarity = (c) => `(${flag(c, 0)})`;
const base = (c) => `${pad(c.card, 30)}   ${pad(c.color, 5)}   ${pad(c.type, 20)}`;
const tight = (c) => `${pad(c.series, 4)} ${pad(c.card, 30)} ${pad(c.color, 5)} ${pad(c.type, 20)}`;

/** Cards grouped under a heading, starting a new page after 50 lines. */
function grouped(out, cards, group, line) {
  let previous = null;
  for (const card of cards) {
    const first = out.open();
    const name = group(card);
    if (name !== previous || first) {
      if (!first) out.add();
      out.add(name);
      out.add();
    }
    previous = name;
    out.add(line(card));
    out.close();
  }
  return cards.length;
}

const series = (c) => seriesName(c.series);
const withRarity = (c) => `   ${base(c)}   ${RARITY[flag(c, 0)] ?? "Common"}`;

const LISTS = {
  owned: ["Cards You Own", (out) => {
    const cards = cardsBy(1).filter((c) => c.qty > 0);
    grouped(out, cards, series, (c) => `${base(c)}${rarity(c)}${str(c.qty, 5)} cards`);
    if (!cards.length) return empty(out, "You Don't Own Any Cards");
    const total = cards.reduce((sum, c) => sum + c.qty, 0);
    out.add("-".repeat(30) + " ".repeat(35) + "-".repeat(10));
    out.add(`${str(cards.length, 4)} cards${str(total, 59)} cards`);
  }],
  needed: ["Cards You Do Not Own", (out) => counted(out, cardsBy(1).filter((c) => !c.qty), "You Own Each Card")],
  all: ["Complete Card Listing by Series", (out) => counted(out, cardsBy(1), "No Cards on File")],
  trade: ["Cards Open for Trade", (out) => {
    if (!grouped(out, cardsBy(1).filter((c) => flag(c, 3) === "T"), series, withRarity)) empty(out, "No Cards Open for Trade");
  }],
  multiple: ["Multiple Card Listing", (out) => {
    const cards = cardsBy(1).filter((c) => c.qty > 1).sort((a, b) => b.qty - a.qty).slice(0, 40);
    out.heading();
    cards.forEach((c) => out.add(`${tight(c)}${rarity(c)}${str(c.qty, out.screen ? 4 : 5)} cards`));
    if (!cards.length) out.center("No Multiple Cards");
  }],
  artist: ["Cards by Artist", (out) => {
    const cards = cardsBy(1).filter((c) => c.artist).sort((a, b) => {
      const [x, y] = [a.artist.toUpperCase(), b.artist.toUpperCase()];
      return x < y ? -1 : x > y ? 1 : 0;
    });
    if (!grouped(out, cards, (c) => noComma(c.artist),
      (c) => `${tight(c)}${rarity(c)}${str(c.qty, out.screen ? 4 : 5)} cards`)) empty(out, "No Cards on File");
  }],
  restricted: ["RESTRICTED Cards", (out) => {
    if (!grouped(out, cardsBy(1).filter((c) => flag(c, 2) === "R"), series, withRarity)) empty(out, "No RESTRICTED Cards");
  }],
  banned: ["BANNED Cards", (out) => {
    if (!grouped(out, cardsBy(1).filter((c) => flag(c, 2) === "B"), series, withRarity)) empty(out, "No BANNED Cards");
  }],
  seriesList: ["Card Series Listing", (out) => names(out, "S")],
  types: ["Card Type Listing", (out) => names(out, "T")],
  artists: ["Artist Listing", (out) => names(out, "A")],
  dealers: ["Card Dealer Listing", (out) => names(out, "D")],
};

function empty(out, text) {
  if (!out.page) out.heading();
  out.center(text);
}
function counted(out, cards, none) {
  grouped(out, cards, series, withRarity);
  if (!cards.length) return empty(out, none);
  out.add("-".repeat(30));
  out.add(`${str(cards.length, 4)} cards`);
}
function names(out, kind) {
  for (const { name } of supportFor(kind)) {
    if (!name) continue;
    out.open();
    out.add(" ".repeat(29) + name);
    out.close();
  }
}

/** Expensive and Valuable: the top cards by price, or those inside a price range. */
function priced(out, field, limit, range) {
  const sold = field === "soldPrice";
  const cards = cardsBy(1)
    .filter((c) => c[field] > 0 && (!range || (c[field] >= range[0] && c[field] <= range[1])))
    .sort((a, b) => b[field] - a[field]).slice(0, limit);
  if (!cards.length) {
    return empty(out, `No Cards Have Been ${sold ? "Sold" : "Purchased"}${range ? " in that Price Range" : ""}`);
  }
  for (const c of cards) {
    out.open();
    out.add(`${tight(c)} ${rarity(c)}${out.screen ? "" : " "} $${str(c[field], 7, 2)}`);
    out.close();
  }
}

function deckList(out, deck) {
  const wanted = new Map(deckLinks(deck.number).map((k) => [k.card, k.qty]));
  const cards = cardsBy(2).filter((c) => wanted.has(c.ref));
  if (!cards.length) return empty(out, "No Cards in Deck");
  let total = 0;
  for (const c of cards) {
    out.open();
    const qty = wanted.get(c.ref);
    total += qty;
    out.add(`${pad(c.card, 30)} ${pad(c.series, 4)} ${pad(c.color, 5)} ${pad(c.type, 20)}${rarity(c)}${str(qty, out.screen ? 4 : 5)} cards`);
    out.close();
  }
  out.add("-".repeat(30) + " ".repeat(out.screen ? 35 : 36) + "-".repeat(10));
  out.add(`${str(cards.length, 4)} Different Cards${str(total, out.screen ? 49 : 50)} Total`);
}

/** Ask where to send a listing, build it and deliver it. */
async function print(title, build, subtitle) {
  const saved = scr.saveScreen();
  const target = await destination();
  if (target) {
    const out = new Listing(target.kind === "screen", title, subtitle);
    build(out);
    if (target.kind === "screen") await preview(out.lines);
    else if (target.kind === "file") download(target.name, out.lines);
    else toPrinter(out.lines);
  }
  scr.setColor(C.ALT);
  scr.restoreScreen(saved);
}

function download(name, lines) {
  const text = lines.join("\r\n").replace(/\r\n\f/g, "\r\n\f") + "\r\n\f";
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

function toPrinter(lines) {
  const paper = document.getElementById("paper");
  paper.replaceChildren(...lines.join("\n").split("\f").map((page) => {
    const pre = document.createElement("pre");
    pre.textContent = page.replace(/^\n/, "");
    return pre;
  }));
  window.print();
}

/** END_DOC(): the scrolling screen preview. */
async function preview(lines) {
  scr.setColor(C.MAIN);
  scr.clear(0, 0, 0, 79);
  scr.say(0, 32, " Screen Preview ", C.BK2);
  zbox(2, 1, 22, 77, C.BK1, true);
  scr.clear(24, 0, 24, 79);
  const zones = buttonBar(24, [[4, " TOP ", "Home"], [12, " PAGE ↑ ", "PgUp"], [23, " LINE ↑ ", "Up"], [35, " QUIT ", "Esc"],
    [45, " LINE ↓ ", "Down"], [56, " PAGE ↓ ", "PgDn"], [67, " BOTTOM ", "End"]]);
  const browse = new Browse(3, 2, 21, 76, () => lines, (line) => line || " ");
  browse.lite = false;
  for (;;) {
    browse.draw();
    const key = await mouseKey(zones);
    if (key === "Esc") return;
    if (key === "Down") browse.row = browse.height - 1;
    if (key === "Up") browse.row = 0;
    browse.navigate(key);
  }
}

async function pickDeck() {
  const saved = scr.saveScreen();
  scr.setColor(C.ALT);
  zbox(2, 47, 15, 76, C.BK2, false);
  scr.say(3, 75, "↑");
  scr.say(12, 75, "↓");
  scr.say(13, 48, rule(28));
  scr.say(14, 48, "    [Enter]   ∙   [Esc]     ");
  const code = { SIDEBOARD: "(S)", TOURNAMENT: "(T)", "GRAND MELEE": "(G)" };
  const browse = new Browse(3, 48, 12, 73, decksByName, (d) => ` ${pad(d.deck, 20)} ${code[d.type.toUpperCase()] ?? "(O)"} `);
  const zones = [[3, 75, 75, "Up", true], [12, 75, 75, "Down", true], [14, 52, 58, "Enter"], [14, 66, 70, "Esc"]];
  let deck = null;
  for (;;) {
    browse.draw();
    let key = await mouseKey(zones, browse.area);
    if (key === "Click") key = browse.click() ? "Enter" : "";
    if (key === "Esc") break;
    if (key === "Enter") {
      deck = browse.current;
      break;
    }
    browse.navigate(key);
  }
  if (deck) {
    const type = deck.type + (deck.type === "Sideboard" || deck.type === "Open Deck" ? " with " : " Deck with ");
    await print(`Deck Listing : ${deck.deck}`, (out) => deckList(out, deck), `${type}${deck.wins} Wins and ${deck.losses} Losses`);
  }
  scr.restoreScreen(saved);
}

const OTHERS = [
  [3, " A. Cards for Trade  ", "trade"], [4, " B. Multiple Cards   ", "multiple"], [5, " C. Expensive Cards  ", "buyPrice"],
  [6, " D. Valuable  Cards  ", "soldPrice"], [7, " E. Cards by Artist  ", "artist"], [8, " F. RESTRICTED Cards ", "restricted"],
  [9, " G. BANNED Cards     ", "banned"], [11, " H. Series Listing   ", "seriesList"], [12, " I. Types Listing    ", "types"],
  [13, " J. Artists Listing  ", "artists"], [14, " K. Dealers Listing  ", "dealers"],
];

async function others() {
  const outer = scr.saveScreen();
  scr.setColor(C.ALT);
  zbox(2, 47, 15, 69, C.BK2, false);
  scr.say(10, 48, rule(21));
  let at = 1;
  for (;;) {
    scr.setColor(C.ALT);
    at = await menu(OTHERS.map(([row, text]) => [row, 48, text]), at);
    if (!at) break;
    const what = OTHERS[at - 1][2];
    if (what.endsWith("Price")) await byPrice(what);
    else await print(...LISTS[what]);
  }
  scr.restoreScreen(outer);
}

async function byPrice(field) {
  const saved = scr.saveScreen();
  scr.setColor(C.MAIN);
  zbox(7, 49, 14, 67, C.BK3, false);
  scr.say(12, 50, rule(17));
  const choice = await menu([[8, 50, " A. Top 10 Cards "], [9, 50, " B. Top 25 Cards "], [10, 50, " C. Top 50 Cards "],
    [11, 50, " D. By $ Amount  "], [13, 50, " E. All Non-Zero "]]);
  let range = null;
  if (choice === 4) {
    scr.clear(8, 50, 13, 66);
    scr.say(8, 50, "  Enter $ Range  ");
    scr.say(10, 51, "from $");
    scr.say(12, 51, "to   $");
    range = [0, 0];
    const amount = (row, i) => ({ row, col: 58, type: "N", width: 7, decimals: 2, value: () => range[i], set: (v) => { range[i] = v; } });
    if ((await read([amount(10, 0), amount(12, 1)])) === "Esc") {
      scr.restoreScreen(saved);
      return;
    }
    range.sort((a, b) => a - b);
  }
  scr.restoreScreen(saved);
  if (!choice) return;
  const limit = [10, 25, 50][choice - 1] ?? Infinity;
  const verb = field === "buyPrice" ? "Bought" : "Sold";
  let title = `Most ${field === "buyPrice" ? "Expensive" : "Valuable"} Cards ${verb}`;
  if (choice < 4) title = `Top ${limit} ${title}`;
  if (range) title = `Cards ${verb} Between $ ${range[0].toFixed(2)} and $ ${range[1].toFixed(2)}`;
  await print(title, (out) => priced(out, field, limit, range));
}

/** The Print pull-down. */
export async function printMenu() {
  scr.setColor(C.ALT);
  zbox(2, 27, 10, 42, C.BK2, false);
  scr.say(6, 28, rule(14));
  scr.say(8, 28, rule(14));
  const items = [[3, 28, " My Card List "], [4, 28, " Cards I Need "], [5, 28, " All Cards    "],
    [7, 28, " Deck List    "], [9, 28, " Others ...   "]];
  let at = 1;
  for (;;) {
    scr.setColor(C.ALT);
    at = await menu(items, at);
    if (!at) return;
    if (at === 4) await pickDeck();
    else if (at === 5) await others();
    else await print(...LISTS[["owned", "needed", "all"][at - 1]]);
  }
}
