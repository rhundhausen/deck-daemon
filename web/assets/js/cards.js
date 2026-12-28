// CARDS(): the main card list, its menu bar and the Support and Misc menus.
import * as scr from "./screen.js";
import { beepShort, nextEvent, showPointer, stuffKey } from "./input.js";
import { Browse, C, askBottom, buttonBar, helpit, menu, mouseKey, noComma, options, pad, pause, read, rule, str, strZ, waitBox, wall, yesNo, zbox } from "./widgets.js";
import { cardsBy, db, flag, nextReference, save, seek } from "./db.js";
import { cardView } from "./cardview.js";
import { cardEdit } from "./cardedit.js";
import { decksScreen } from "./decks.js";
import { maintain } from "./support.js";
import { printMenu, today } from "./reports.js";

const MENU = [[2, "View"], [8, "Edit"], [14, "Add"], [19, "Copy"], [25, "Order"], [32, "Print"], [39, "Support"], [48, "Decks"], [55, "Misc"], [61, "Quit"]];

const mark = (c) => (c.updated ? "♦" : " ");
const kind = (c) => `${pad(c.type, 20)} ${flag(c, 0) === " " ? " " : "∙"}${flag(c, 0)}`;
const count = (c) => `${strZ(c.qty, 5)}  `;
const s = (c) => pad(c.series, 4);
const n = (c) => pad(c.card, 30);
const k = (c) => pad(c.color, 5);
const ORDERS = {
  1: ["Series     Card Name/Description      Color      Type / Rarity      Cards", [6, 30, 5, 23, 5],
    (c) => `${mark(c)} ${s(c)}  ${n(c)} ${k(c)} ${kind(c)}${count(c)}`],
  2: ["    Card Name/Description      Series Color      Type / Rarity      Cards", [30, 6, 5, 23, 5],
    (c) => `${mark(c)}${n(c)}  ${s(c)}  ${k(c)} ${kind(c)}${count(c)}`],
  3: ["Color Series     Card Name/Description           Type / Rarity      Cards", [5, 6, 30, 23, 5],
    (c) => `${mark(c)}${k(c)}  ${s(c)}  ${n(c)} ${kind(c)}${count(c)}`],
  4: ["     Type / Rarity      Series     Card Name/Description      Color Cards", [23, 6, 30, 5, 5],
    (c) => `${mark(c)}${kind(c)}  ${s(c)}  ${n(c)} ${k(c)}${count(c)}`],
  5: ["Series Color     Card Name/Description           Type / Rarity      Cards", [6, 5, 30, 23, 5],
    (c) => `${mark(c)} ${s(c)}  ${k(c)} ${n(c)} ${kind(c)}${count(c)}`],
};

const light = (at) => scr.say(0, MENU[at][0] - 1, ` ${MENU[at][1]} `, C.BK2);

/** Runs until the visitor quits. */
export async function cardsScreen() {
  let order = 1;
  scr.setColor(C.MAIN);
  zbox(2, 1, 22, 77, C.BK1, true);
  scr.say(0, 2, MENU.map(([, word]) => word).join("  "));
  const heading = () => {
    scr.setColor(C.MAIN);
    scr.say(3, 3, ORDERS[order][0]);
    scr.say(4, 3, ORDERS[order][1].map(rule).join(" "));
  };
  heading();
  [[4, "T"], [5, "▲"], [6, "↑"], [20, "↓"], [21, "▼"], [22, "B"]].forEach(([row, ch]) => scr.say(row, 77, ch, C.SHOW));
  const zones = [[4, 77, 77, "Home"], [5, 77, 77, "PgUp", true], [6, 77, 77, "Up", true], [20, 77, 77, "Down", true],
    [21, 77, 77, "PgDn", true], [22, 77, 77, "End"],
    ...MENU.map(([col, word]) => [0, col, col + word.length - 1, word[0]])];
  if (options.buttons) {
    zones.push(...buttonBar(22, [[4, " TOP ", "Home"], [12, " PAGE ↑ ", "PgUp"], [23, " LINE ↑ ", "Up"],
      [45, " LINE ↓ ", "Down"], [56, " PAGE ↓ ", "PgDn"], [67, " BOTTOM ", "End"]]));
  }
  helpit("Press the first letter of the command on the top line.");

  const browse = new Browse(5, 2, 21, 76, () => cardsBy(order), (c) => ORDERS[order][2](c));
  const quantity = (card, value) => {
    card.qty = Math.max(0, Math.min(999, value));
    card.updated = true;
    save();
  };
  const follow = (card) => browse.goTo(Math.max(0, browse.list().indexOf(card)));
  /** Clear the scroll controls, as the program does while a menu is in use. */
  const quiet = () => {
    const before = scr.getColor();
    scr.setColor(C.MAIN);
    scr.clear(4, 77, 6, 77);
    scr.clear(20, 77, 22, 77);
    scr.clear(22, 4, 22, 74);
    scr.setColor(before);
  };
  /** Keep one card on the first line and give the rest of the screen to a form. */
  const formScreen = (card) => {
    scr.setColor(C.MAIN);
    wall(6, 0, 23, 79);
    scr.say(6, 2, "▄".repeat(77), C.BK1);
    scr.sayAttr(5, 2, card ? ORDERS[order][2](card) : " ".repeat(75), card ? scr.getColor().enh : scr.getColor().std);
  };
  const newCard = async (template, mode, menuItem) => {
    const card = { ...template, ref: nextReference(), updated: true };
    formScreen(mode === "copy" ? template : null);
    light(menuItem);
    const ended = await cardEdit(card, mode);
    if (ended === "Esc") {
      const answer = await askBottom("[Esc] Pressed : Do you want me to save this card? [Y/N]");
      if (answer.toUpperCase() === "N") return;
    }
    db.cards.push(card);
    save();
    follow(card);
  };

  for (;;) {
    scr.setColor(C.MAIN);
    browse.draw();
    let key = await mouseKey(zones, browse.area, options.inventory);
    const card = browse.current;
    if (key === "Click" || key === "RightClick") {
      if (!browse.click()) continue;
      if (options.inventory) {
        beepShort();
        quantity(browse.current, browse.current.qty + (key === "Click" ? 1 : -1));
        continue;
      }
      key = "V";
    }
    if (browse.navigate(key)) continue;
    const saved = scr.saveScreen();

    if (key === "A" || key === "Ins") {
      browse.dim();
      await newCard({
        series: "", card: "", color: "", type: "", flags: "    ", cost: "", artist: "", desc: "",
        qty: 0, buyFrom: "", buyPrice: 0, soldTo: "", soldPrice: 0,
      }, "add", 2);
    } else if (key === "O" || key === "Tab") {
      light(4);
      order = (order % 5) + 1;
      heading();
      browse.goTop();
      browse.draw();
      scr.say(0, 24, " Order ", C.MAIN);
      continue;
    } else if (key === "S") {
      browse.dim();
      light(6);
      await supportMenu(quiet);
    } else if (key === "D") {
      browse.dim();
      light(7);
      await decksScreen();
      browse.goTop();
    } else if (key === "P") {
      browse.dim();
      light(5);
      quiet();
      await printMenu();
    } else if (key === "M") {
      browse.dim();
      light(8);
      const choice = await miscMenu();
      scr.restoreScreen(saved);
      browse.dim();
      light(8);
      await misc(choice);
      if (choice === 1) continue;
    } else if (key === "Q" || key === "Esc") {
      browse.dim();
      light(9);
      scr.setColor(C.ALT);
      zbox(11, 16, 13, 63, C.BK2, false);
      scr.say(12, 18, "Shall I QUIT and exit the program?     /    ");
      if (await yesNo(12, 53, 59)) return;
    } else if (!card) {
      continue;
    } else if (key === "V" || key === "Enter") {
      browse.dim();
      light(0);
      await cardView(card);
    } else if (key === "E") {
      formScreen(card);
      light(1);
      card.updated = true;
      await cardEdit(card, "edit");
      save();
      follow(card);
    } else if (key === "C") {
      await newCard(card, "copy", 3);
    } else if (key === "+" || key === "-") {
      quantity(card, card.qty + (key === "+" ? 1 : -1));
      continue;
    } else if (key === "0") {
      quantity(card, 0);
      continue;
    } else if (/^[1-9]$/.test(key)) {
      browse.dim();
      stuffKey(key);
      await read([{
        row: browse.r1 + browse.row, col: 72, type: "N", width: 3, blankZero: true, value: () => card.qty, set: (v) => quantity(card, v),
      }]);
      continue;
    }
    scr.restoreScreen(saved);
  }

  /** Misc functions that act on the list. The rest are in the functions below. */
  async function misc(choice) {
    const card = browse.current;
    if (choice === 1) {
      const saved = scr.saveScreen();
      let text = "";
      scr.setColor(C.ALT);
      zbox(11, 13, 13, 66, C.BK2, false);
      scr.say(12, 15, "What card are you looking for");
      const key = await read([{ row: 12, col: 45, width: 20, value: () => text, set: (v) => { text = v.trim(); } }]);
      scr.restoreScreen(saved);
      scr.say(0, 54, " Misc ", C.MAIN);
      if (key === "Esc" || !text) return;
      order = 2;
      heading();
      const at = seek(2, text);
      browse.goTo(at < 0 ? browse.list().length - 1 : at);
    } else if (choice === 2) {
      scr.setColor(C.ALT);
      zbox(10, 13, 15, 66, C.BK2, false);
      scr.say(12, 15, "Sorry : Graphics image not found or not supported.");
      await pause(14, 38);
    } else if (choice === 3 && card) {
      scr.setColor(C.MAIN);
      wall(6, 0, 23, 79);
      scr.say(6, 2, "▄".repeat(77), C.BK1);
      scr.sayAttr(5, 2, ORDERS[order][2](card), scr.getColor().enh);
      zbox(13, 20, 15, 57, C.BK1, true);
      scr.say(14, 22, "Shall I ERASE this card?     /    ");
      if (await yesNo(14, 47, 53)) {
        db.cards = db.cards.filter((c) => c !== card);
        db.links = db.links.filter((link) => link.card !== card.ref);
        save();
      }
    } else if (choice === 4) {
      helpit("Press [ESC] to abort or any other key to continue");
      scr.setColor(C.ALT);
      zbox(4, 10, 16, 69, C.BK2, false);
      scr.say(5, 30, "Packing the Card List");
      ["This command packs your card list by physically removing", "all cards that you've told it to ERASE.  This command   ",
        "also attempts to correct any corruption that you may be ", "experiencing.  It is usually not necessary to run this  ",
        "command unless you need to reclaim your hard drive space", "or if you have experienced an abnormal system shutdown  ",
        "and have found corrupted information.                   "].forEach((line, i) => scr.say(7 + i, 12, line));
      if ((await pause(15, 38)) !== "Esc") {
        await waitBox(19, "Please Wait : Packing the Card List");
        db.links = db.links.filter((link) => link.qty > 0);
        save();
        browse.goTop();
      }
    } else if (choice === 5 && card) {
      quantity(card, card.qty + 1);
    } else if (choice === 6 && card) {
      quantity(card, card.qty - 1);
    } else if (choice === 7) {
      helpit("Press [ESC] to abort or any other key to continue");
      scr.setColor(C.ALT);
      zbox(5, 10, 14, 69, C.BK2, false);
      scr.say(6, 33, "Resetting Cards");
      ["This command removes all of the update flags from your  ", "card list.  The flags appear as you make changes to your",
        "inventory, such as editing, increasing or decreasing the", "amount of cards."].forEach((line, i) => scr.say(8 + i, 12, line));
      if ((await pause(13, 38)) !== "Esc") {
        await waitBox(18, "Please Wait : Resetting the Card List");
        db.cards.forEach((c) => { c.updated = false; });
        save();
        browse.goTop();
      }
    } else if (choice === 8) {
      await userInfo();
    } else if (choice === 9) {
      quiet();
      await trivia();
      browse.goTop();
    } else if (choice === 10) {
      await credits();
    }
  }
}

async function supportMenu(quiet) {
  scr.setColor(C.ALT);
  zbox(2, 37, 8, 47, C.BK2, false);
  const items = ["Colors", "Series", "Types", "Artists", "Dealers"].map((t, i) => [3 + i, 38, ` ${pad(t, 7)} `]);
  let at = 1;
  for (;;) {
    scr.setColor(C.ALT);
    at = await menu(items, at);
    if (!at) return;
    quiet();
    await maintain("CSTAD"[at - 1]);
  }
}

async function miscMenu() {
  scr.setColor(C.ALT);
  zbox(2, 49, 13, 64, C.BK2, false);
  return menu([" Locate Card  ", " View Graphic ", " Erase Card   ", " Pack Cards   ", " Increase [+] ", " Decrease [-] ",
    " Reset Cards  ", " User Info    ", " Trivia       ", " About        "].map((t, i) => [3 + i, 50, t]));
}

async function userInfo() {
  helpit("Press [PGDN] to save or [ESC] to abort");
  scr.setColor(C.ALT);
  zbox(5, 12, 19, 68, C.BK2, false);
  scr.say(6, 32, "User Information");
  scr.say(14, 13, rule(55));
  scr.say(17, 13, rule(55));
  const line = (row, label, field, width, extra) => {
    scr.say(row, 14, label);
    return { row, col: 37, width, value: () => db.info[field], set: (v) => { db.info[field] = v; }, ...extra };
  };
  const money = { type: "N", decimals: 2 };
  await read([
    line(8, "Name .................", "name", 30),
    line(9, "Address ..............", "address", 30),
    line(10, "City .................", "city", 15),
    line(11, "State ................", "state", 15),
    line(12, "Zip Code .............", "zip", 10),
    line(13, "Telephone ............", "phone", 10, { mask: "(###) ###-####" }),
    line(15, "Collection Expense ...", "spent", 8, money),
    line(16, "Collection Worth .....", "worth", 8, money),
    line(18, "Report Heading .......", "heading", 30),
  ]);
  save();
}

/** The two trivia pages. */
async function trivia() {
  const cards = db.cards;
  const total = (list, value) => list.reduce((sum, c) => sum + value(c), 0);
  const have = cards.filter((c) => c.qty > 0);
  const dearest = (field) => cards.reduce((best, c) => (c[field] > (best?.[field] ?? 0) ? c : best), null);
  const biggest = (who, price) => {
    const sums = new Map();
    for (const c of cards) if (c[who]) sums.set(c[who], (sums.get(c[who]) ?? 0) + c[price]);
    const [top] = [...sums].sort((a, b) => b[1] - a[1]);
    return top?.[1] > 0 ? top : null;
  };

  scr.setColor(C.ALT);
  zbox(3, 7, 21, 71, C.BK2, false);
  scr.say(4, 9, "Page 1              ─ Deck Daemon Trivia ─");
  scr.setColor(C.TALK);
  scr.say(5, 8, rule(63));
  [
    "      Number of cards (have) :      of      different", "      Number of cards (need) :",
    "     Number of series (have) :      of", "   Number of tradeable cards :      different",
    "      Total purchase dollars :         (x Quantity =        )", "         Total sales dollars :         (x Quantity =        )",
    "  Most expensive card bought :", "                             :", "    Most expensive card sold :", "                             :",
    "        Most purchase $ from :", "             Most sales $ to :",
  ].forEach((line, i) => scr.say(7 + i, 9, line));
  scr.setColor(C.TRIV);
  scr.say(7, 39, str(total(cards, (c) => c.qty), 5));
  scr.say(7, 47, str(have.length, 5));
  scr.say(8, 39, str(cards.length - have.length, 5));
  scr.say(9, 39, str(new Set(have.map((c) => c.series)).size, 5));
  scr.say(9, 47, str(new Set(cards.map((c) => c.series)).size, 5));
  scr.say(10, 39, str(have.filter((c) => flag(c, 3) === "T").length, 5));
  scr.say(11, 39, str(total(cards, (c) => c.buyPrice), 8, 2));
  scr.say(11, 61, str(total(cards, (c) => c.buyPrice * c.qty), 8, 2));
  scr.say(12, 39, str(total(cards, (c) => c.soldPrice), 8, 2));
  scr.say(12, 61, str(total(cards, (c) => c.soldPrice * c.qty), 8, 2));
  for (const [row, field] of [[13, "buyPrice"], [15, "soldPrice"]]) {
    const best = dearest(field);
    scr.say(row, 39, str(best?.[field] ?? 0, 8, 2));
    scr.say(row + 1, 40, best?.card ?? "");
  }
  for (const [row, who, price] of [[17, "buyFrom", "buyPrice"], [18, "soldTo", "soldPrice"]]) {
    const top = biggest(who, price);
    if (!top) continue;
    scr.say(row, 40, noComma(top[0]));
    scr.say(row, 56, `($${str(top[1], 8, 2)})`);
  }
  helpit("Press any key to continue");
  await pause(20, 37);
  scr.setColor(C.ALT);
  scr.clear(7, 9, 20, 69);

  scr.say(4, 9, "Page 2              ─ Deck Daemon Trivia ─");
  const type = (text) => (c) => c.type.toUpperCase().startsWith(text);
  const color = (text) => (c) => c.color.toUpperCase() === text;
  const flagged = (at, letter) => (c) => flag(c, at) === letter;
  const special = (c) => type("LAND-SPECIAL")(c) || type("LAND-LEGENDARY")(c);
  [
    ["ARTIFACT", type("ARTIFACT")], ["LAND", type("LAND"), "GR/B"], ["SPECIAL LAND", special], ["BLACK", color("BLACK"), "N/B"],
    ["BLUE", color("BLUE"), "B+/B"], ["GREEN", color("GREEN"), "G+/B"], ["RED", color("RED"), "R/B"],
    ["WHITE", color("WHITE"), "W+/B"], ["GOLD", color("GOLD"), "GR+/B"], ["COMMON", flagged(0, "C")],
    ["UNCOMMON", flagged(0, "U")], ["RARE", flagged(0, "R")], ["RESTRICTED", flagged(2, "R")], ["BANNED", flagged(2, "B")],
  ].forEach(([label, test, tint], i) => {
    const row = 6 + i;
    const match = cards.filter(test);
    scr.say(row, 13, `${`Number of ${label} cards`.padStart(28)} :      of      different`, C.TALK);
    if (tint && options.color) scr.say(row, 35 - label.length, label, tint);
    scr.say(row, 43, str(total(match, (c) => c.qty), 5), C.TRIV);
    scr.say(row, 51, str(match.length, 5), C.TRIV);
  });
  if (options.color) {
    scr.say(8, 23, "SPECIAL", "BG+/B");
    scr.say(8, 31, "LAND", "GR/B");
  }
  await pause(20, 37);
}

async function credits() {
  helpit("Press any key to continue");
  scr.setColor(C.ALT);
  zbox(2, 15, 22, 64, C.BK1, true);
  scr.say(3, 31, "DECK DAEMON");
  scr.say(5, 34, "Version 1.2");
  ["      Developer : Richard Hundhausen", "      Technical : Aaron Detmar", "                : Dave Jordan", "                : Joel Lytle",
    "                : Jon Beck", "                : Tom Gilmore", "                : Ed Willis", "                : Jake Miller",
    "        Artwork : Brian Jackson", "       Security : S. Mike Pavelec", "  Serial Number : "].forEach((line, i) => scr.say(7 + i, 21, line));
  scr.say(19, 21, " (C) 1994, Bard's Quest Software, Inc.");
  scr.say(17, 39, "0000000000", C.TRIV);
  if (!options.color) {
    await pause(21, 38);
    return;
  }
  const colors = ["N", "G", "BG", "R", "RB", "GR", "W", "N+", "B+", "G+", "BG+", "R+", "RB+", "GR+", "W+"];
  scr.say(21, 38, " Ok ", C.BUTT);
  showPointer(true);
  for (let i = 0; ; i = (i + 1) % colors.length) {
    scr.say(3, 28, "   DECK DAEMON   ", `${colors[i]}/B`);
    const e = await nextEvent(110);
    if (e?.key || (e?.click && e.row === 21 && e.col >= 38 && e.col <= 41)) break;
  }
  showPointer(false);
}

/** The empty screen behind everything: wall, title line and status line. */
export async function backdrop() {
  wall(0, 0, 24, 79);
  scr.setColor(C.MAIN);
  scr.say(0, 0, " ".repeat(80));
  scr.say(24, 0, " ".repeat(80));
  scr.say(0, 71, today());
  scr.say(24, 64, "DECK DAEMON 1.2");
  // Every surviving screenshot shows this divider in grey, not in the text color.
  scr.say(0, 69, "│", options.color ? "W/N*" : C.MAIN);
  scr.say(24, 62, "│");
  const saved = scr.saveScreen();
  await waitBox(12, "Please Wait : Preparing Databases", true);
  scr.restoreScreen(saved);
}
