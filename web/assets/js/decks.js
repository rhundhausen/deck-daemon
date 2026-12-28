// The Decks screen: deck list, deck builder, statistics and random drawing.
import * as scr from "./screen.js";
import { beepLong, clearKeys, sleep, stuffKey } from "./input.js";
import { Browse, C, buttonBar, helpit, message, mouseKey, pad, read, rule, str, strZ, waitBox, wall, yesNo, zbox } from "./widgets.js";
import { cardsBy, db, deckLinks, decksByName, flag, linkQty, save, seek, setLink } from "./db.js";
import { cardView } from "./cardview.js";
import { pickDeckType } from "./support.js";

const COLORS = ["BLACK", "BLUE", "GREEN", "RED", "WHITE", "GOLD"];
const TYPES = ["ARTIFACT", "ENCHANT", "INSTANT", "INTERRUPT", "LAND", "SORCERY", "SUMMON"];
const VIEW_KEYS = "Commands : [↑], [↓], [Enter] Views, [Esc] Returns";

const isType = (deck, name) => deck.type.toUpperCase() === name;

/** The first warning of DECK_WARN(): is this a legal size for the deck's type? */
async function sizeWarning(deck) {
  if (isType(deck, "TOURNAMENT") && deck.cards < 60) {
    await message(10, 15, 15, 63, 17, "Tournament Decks should be at least 60 cards.", 38);
  } else if (isType(deck, "SIDEBOARD") && deck.cards !== 15) {
    await message(10, 18, 15, 60, 20, "Sideboards should be exactly 15 cards.", 38);
  } else if (isType(deck, "GRAND MELEE") && deck.cards < 100) {
    await message(10, 14, 15, 64, 16, "Grand Melee Decks should be at least 100 cards.", 38);
  }
}

/** Counts for the panel: six colors, seven types, restricted, banned, total. */
function tally(number) {
  const counts = Array(16).fill(0);
  const cards = new Map(db.cards.map((c) => [c.ref, c]));
  for (const { card, qty } of deckLinks(number)) {
    const c = cards.get(card);
    if (!c) continue;
    const color = COLORS.indexOf(c.color.toUpperCase());
    const type = TYPES.findIndex((t) => c.type.toUpperCase().startsWith(t));
    if (color >= 0) counts[color] += qty;
    if (type >= 0) counts[6 + type] += qty;
    if (flag(c, 2) === "R") counts[13] += qty;
    if (flag(c, 2) === "B") counts[14] += qty;
    counts[15] += qty;
  }
  return counts;
}

const inDeck = (number) => {
  const wanted = new Set(deckLinks(number).map((k) => k.card));
  return cardsBy(2).filter((c) => wanted.has(c.ref));
};
const noCards = (c1, c2, okCol) =>
  message(11, c1, 16, c2, c1 + 2, "Sorry : No cards found in deck.  Use EDIT to build.", okCol, false);

async function viewFrom(browse, card, reference) {
  const saved = scr.saveScreen();
  browse.dim();
  await cardView(card, reference);
  scr.setColor(C.MAIN);
  scr.restoreScreen(saved);
}

const BUILD_ORDERS = {
  1: ["      Series / Card Name       Color         Type         No.", [30, 5, 20, 3],
    (c) => `${pad(c.series, 4)}∙${pad(c.card, 25)} ${pad(c.color, 5)} ${pad(c.type, 20)}`],
  2: ["      Card Name / Series       Color         Type         No.", [30, 5, 20, 3],
    (c) => `${pad(c.card, 25)}∙${pad(c.series, 4)} ${pad(c.color, 5)} ${pad(c.type, 20)}`],
  3: ["Color       Series / Card Name               Type         No.", [5, 30, 20, 3],
    (c) => `${pad(c.color, 5)} ${pad(c.series, 4)}∙${pad(c.card, 25)} ${pad(c.type, 20)}`],
  4: ["        Type               Series / Card Name       Color No.", [20, 30, 5, 3],
    (c) => `${pad(c.type, 20)} ${pad(c.series, 4)}∙${pad(c.card, 25)} ${pad(c.color, 5)}`],
  5: ["Ser. Color         Card Name                 Type         No.", [4, 5, 25, 20, 3],
    (c) => `${pad(c.series, 4)} ${pad(c.color, 5)} ${pad(c.card, 25)} ${pad(c.type, 20)}`],
};

/** DECKBUILD(): view a deck, or build one by adding and removing cards. */
async function deckBuild(deck, mode) {
  const viewing = mode === "Viewing";
  let order = 1;
  let counts;
  const showCounts = () => {
    counts = tally(deck.number);
    counts.forEach((n, i) => scr.say(i + (i < 13 ? 3 : i < 15 ? 4 : 5), 9, str(n, 3), C.SHOW));
  };
  scr.setColor(C.MAIN);
  wall(1, 0, 23, 79);
  zbox(2, 1, 22, 12, C.BK1, true);
  ["Black", "Blue", "Green", "Red", "White", "Gold", "Artfact", "Enchant", "Instant", "Intrrpt", "Land", "Sorcery",
    "Summon", rule(10), "Rstrctd", "Banned", "═".repeat(10), "Cards", "Deck"].forEach((t, i) => scr.say(3 + i, 2, t));
  scr.say(21, 8, str(deck.cards, 4), C.SHOW);
  showCounts();
  const title = `${mode} : ${deck.deck.toUpperCase()} (${deck.type.toUpperCase()})`;
  zbox(2, 15, 22, 77, C.BK1, true);
  scr.say(3, Math.floor(46 - title.length / 2), title);
  const heading = () => {
    scr.say(5, 16, BUILD_ORDERS[order][0]);
    scr.say(6, 16, BUILD_ORDERS[order][1].map(rule).join(" "));
  };
  heading();
  const zones = buttonBar(22, [[16, " TOP ", "Home"], [22, " PGUP ", "PgUp"], [29, " LINE ↑ ", "Up"], [38, " QUIT ", "Esc"],
    viewing ? [46, " VIEW ", "Enter"] : [45, " ORDER ", "Tab"],
    [53, " LINE ↓ ", "Down"], [62, " PGDN ", "PgDn"], [69, " BOTTOM ", "End"]]);
  helpit(viewing ? VIEW_KEYS : "Commands : [+], [-], [Tab] Order, [Ent] View, [A-Z] Searches");

  if (viewing) {
    if (!counts[15]) {
      await noCards(19, 73, 45);
      return;
    }
    const saved = scr.saveScreen();
    await waitBox(13, "Please Wait : Gathering Cards for this Deck.");
    scr.restoreScreen(saved);
  }
  const fixed = viewing ? inDeck(deck.number) : null;
  const quantity = (c) => linkQty(deck.number, c.ref);
  const browse = new Browse(7, 15, 21, 77, () => fixed ?? cardsBy(order),
    (c) => ` ${BUILD_ORDERS[order][2](c)}${strZ(quantity(c), 4)} `);

  for (;;) {
    browse.draw();
    let key = await mouseKey(zones, browse.area, !viewing);
    if (key === "Click" || key === "RightClick") {
      const action = viewing ? "Enter" : key === "Click" ? "+" : "-";
      key = browse.click() ? action : "";
    }
    if (key === "Esc") {
      deck.count = counts[15];
      save();
      return;
    }
    if (key === "Enter") {
      if (browse.current) await viewFrom(browse, browse.current);
    } else if (!viewing && key === "Tab") {
      order = (order % 5) + 1;
      heading();
      browse.goTop();
    } else if (!viewing && (key === "+" || key === " ")) {
      if (counts[15] >= deck.cards) {
        await message(11, 20, 16, 71, 22, "Sorry : You've filled the capacity of this deck.", 45);
        clearKeys();
      } else if (browse.current && !(await refused(deck, browse.current, quantity(browse.current)))) {
        setLink(deck.number, browse.current.ref, quantity(browse.current) + 1);
        deck.count = counts[15] + 1;
        showCounts();
        save();
      }
    } else if (!viewing && key === "-") {
      const had = browse.current ? quantity(browse.current) : 0;
      if (had > 0) {
        setLink(deck.number, browse.current.ref, had - 1);
        deck.count = counts[15] - 1;
        showCounts();
        save();
      } else {
        await message(11, 17, 16, 75, 19, "Sorry : You don't have any of these cards in this deck.", 45);
      }
    } else if (!browse.navigate(key) && !viewing && /^[A-Z]$/.test(key)) {
      await search(browse, order, key);
    }
  }
}

/** The deck construction rules of 1994. Basic lands are unlimited. */
async function refused(deck, card, had) {
  const tournament = isType(deck, "TOURNAMENT");
  const melee = isType(deck, "GRAND MELEE");
  const type = card.type.toUpperCase();
  const limited = !type.startsWith("LAND") || type.includes("SPECIAL") || type.includes("LEGENDARY");
  const say = (c1, c2, col, text) => message(11, c1, 16, c2, col, text, 45);
  if (tournament && had > 3 && limited) await say(20, 72, 22, "Tournament Decks may contain only 4 of this card.");
  else if (melee && had > 5 && limited) await say(20, 73, 22, "Grand Melee Decks may contain only 6 of this card.");
  else if (tournament && flag(card, 2) === "B") await say(22, 71, 24, "Tournament Decks may not contain BANNED cards.");
  else if (melee && flag(card, 2) === "B") await say(22, 72, 24, "Grand Melee Decks may not contain BANNED cards.");
  else if (tournament && flag(card, 2) === "R" && had > 0) await say(17, 75, 18, "Tournament Decks can't contain multiple RESTRICTED cards.");
  else if (melee && flag(card, 2) === "R" && had > 0) await say(17, 76, 18, "Grand Melee Decks can't contain multiple RESTRICTED cards.");
  else return false;
  return true;
}

async function search(browse, order, letter) {
  const [what, width, c1, c2] = { 2: ["card", 20, 19, 72], 3: ["color", 10, 24, 67], 4: ["type", 20, 19, 72] }[order] ?? ["series", 4, 26, 65];
  const saved = scr.saveScreen();
  browse.dim();
  scr.setColor(C.ALT);
  zbox(12, c1, 14, c2, C.BK2, false);
  const label = `What ${what} are you looking for`;
  scr.say(13, c1 + 2, label);
  stuffKey(letter);
  let text = "";
  const key = await read([{ row: 13, col: c1 + 3 + label.length, width, upper: true, value: () => text, set: (v) => { text = v; } }]);
  scr.setColor(C.MAIN);
  scr.restoreScreen(saved);
  if (key === "Esc" || !text) return;
  const at = seek(order, text);
  if (at < 0) beepLong();
  else browse.goTo(at);
}

/** DECKSTATS(): each card's share of the deck. */
async function deckStats(deck) {
  const total = deckLinks(deck.number).reduce((sum, k) => sum + k.qty, 0);
  scr.setColor(C.MAIN);
  wall(1, 0, 23, 79);
  zbox(2, 1, 22, 77, C.BK1, true);
  scr.say(3, 29, "Viewing Deck Statistics");
  scr.say(5, 2, "    Card Name/Description       Color          Type         Cards Occurence");
  scr.say(6, 2, [30, 7, 20, 5, 9].map(rule).join(" "));
  const zones = buttonBar(22, [[3, " TOP ", "Home"], [11, " PGUP ", "PgUp"], [20, " LINE ↑ ", "Up"], [31, " QUIT ", "Esc"],
    [39, " VIEW ", "Enter"], [48, " LINE ↓ ", "Down"], [59, " PGDN ", "PgDn"], [68, " BOTTOM ", "End"]]);
  helpit(VIEW_KEYS);
  if (!total) {
    await noCards(11, 65, 37);
    return;
  }
  const saved = scr.saveScreen();
  await waitBox(13, "Please Wait : Gathering Cards for this Deck.");
  scr.restoreScreen(saved);
  const quantity = (c) => linkQty(deck.number, c.ref);
  const cards = inDeck(deck.number).sort((a, b) => quantity(b) - quantity(a));
  const browse = new Browse(7, 1, 21, 77, () => cards, (c) =>
    ` ${pad(c.card, 30)}  ${pad(c.color, 5)}  ${pad(c.type, 20)}${strZ(quantity(c), 4)}${str((quantity(c) / total) * 100, 9, 2)} %  `);
  await lookThrough(browse, zones);
}

async function lookThrough(browse, zones, extra) {
  for (;;) {
    browse.draw();
    let key = await mouseKey(zones, browse.area);
    if (key === "Click") key = browse.click() ? "Enter" : "";
    if (key === "Esc") return;
    if (key === "Enter") await viewFrom(browse, browse.current.of ?? browse.current, browse.current.draw);
    else if (extra && (key === "D" || key === " ")) await extra();
    else browse.navigate(key);
  }
}

/** DECKDRAW(): shuffle the deck and deal from it. */
async function deckDraw(deck, count) {
  scr.setColor(C.MAIN);
  wall(1, 0, 23, 79);
  zbox(2, 4, 22, 74, C.BK1, true);
  scr.say(3, 25, "Drawing Random Cards from Deck");
  scr.say(5, 6, "Draw      Card Name/Description        Color           Type        ");
  scr.say(6, 6, [4, 30, 7, 20].map(rule).join("  "));
  const zones = buttonBar(22, [[5, " TOP ", "Home"], [11, " PGUP ", "PgUp"], [18, " LINE ↑ ", "Up"], [27, " DRAW ", "D"],
    [35, " QUIT ", "Esc"], [43, " VIEW ", "Enter"], [50, " LINE ↓ ", "Down"], [59, " PGDN ", "PgDn"], [66, " BOTTOM ", "End"]]);
  helpit("Commands : [↑], [↓], [D]raw, [Enter] Views, [Esc] Returns");
  const saved = scr.saveScreen();
  await waitBox(13, "Please Wait : Shuffling Cards.");
  scr.restoreScreen(saved);

  const library = inDeck(deck.number).flatMap((c) => Array(linkQty(deck.number, c.ref)).fill(c));
  const drawn = [];
  const draw = () => {
    const [of] = library.splice(Math.floor(Math.random() * library.length), 1);
    drawn.push({ of, draw: drawn.length + 1 });
  };
  while (drawn.length < count && library.length) draw();
  const browse = new Browse(7, 5, 21, 73, () => drawn, (d) =>
    `${str(d.draw, 5)}  ${pad(d.of.card, 30)}  ${pad(d.of.color, 5)}    ${pad(d.of.type, 20)} `);
  await lookThrough(browse, zones, async () => {
    if (library.length) {
      draw();
      browse.goBottom();
    } else {
      await message(11, 10, 16, 68, 12, "Sorry : You have drawn all of the cards from this deck.", 38);
    }
  });
}

/** The editable line of the deck list. */
const deckFields = (deck, row, adding) => {
  const number = (col, field, width) => ({
    row, col, type: "N", width, value: () => deck[field], set: (v) => { deck[field] = v; },
  });
  return [
    { row, col: 8, width: 20, value: () => deck.deck, set: (v) => { deck.deck = v; } },
    {
      row, col: 30, width: 12, value: () => deck.type, when: () => pickDeckType(deck, row),
      after: () => {
        if (!adding || deck.cards >= 1) return;
        deck.cards = { TOURNAMENT: 60, SIDEBOARD: 15, "GRAND MELEE": 100 }[deck.type.toUpperCase()] ?? 0;
        scr.say(row, 52, str(deck.cards, 4), "B+/W*");
      },
    },
    { ...number(52, "cards", 4), after: () => sizeWarning(deck) },
    number(58, "wins", 3),
    number(65, "losses", 3),
  ];
};

/** DECKS(): the deck list. */
export async function decksScreen() {
  scr.setColor(C.MAIN);
  wall(1, 0, 23, 79);
  zbox(2, 6, 22, 71, C.BK1, true);
  scr.say(3, 7, "     Name of Deck      Type of Deck  Cards   Max   Wins  Losses ");
  scr.say(4, 7, ` ${[20, 12, 5, 5, 4, 6].map(rule).join("  ")} `);
  scr.say(5, 71, "↑");
  scr.say(19, 71, "↓");
  scr.say(20, 7, "──────┬─────┬──────┬──────┬────────────┬────────────────┬───────");
  scr.say(21, 7, " View │ Add │ Edit │ Kill │ Statistics │ Random Drawing │ Quit  ");
  helpit("Press the first letter of the command on the bottom line.");
  const browse = new Browse(5, 7, 19, 70, decksByName, (d) =>
    ` ${pad(d.deck, 20)}  ${pad(d.type, 12)}${str(d.count, 6)} of${str(d.cards, 5)}${str(d.wins, 5)}${str(d.losses, 7)}   `);
  const zones = [[5, 71, 71, "Up", true], [19, 71, 71, "Down", true], [21, 7, 12, "V"], [21, 14, 18, "A"], [21, 20, 25, "E"],
    [21, 27, 32, "K"], [21, 34, 45, "S"], [21, 47, 62, "R"], [21, 64, 70, "Q"]];
  const press = (col, label) => scr.say(21, col, ` ${label} `, C.BK2);

  for (;;) {
    scr.setColor(C.MAIN);
    browse.draw();
    let key = await mouseKey(zones, browse.area);
    if (key === "Click") key = browse.click() ? "V" : "";
    if (browse.navigate(key)) continue;
    const saved = scr.saveScreen();
    const deck = browse.current;
    if (key === "Q" || key === "Esc") {
      press(64, "Quit");
      await sleep(200);
      return;
    }
    if (key === "A" || key === "Ins") {
      press(14, "Add");
      browse.r2--;
      browse.goBottom();
      browse.dim();
      const row = browse.r1 + Math.min(browse.list().length, browse.height);
      browse.r2++;
      const fresh = {
        number: Math.max(0, ...db.decks.map((d) => d.number)) + 1, deck: "", type: "Open Deck", count: 0, cards: 0, wins: 0, losses: 0,
      };
      scr.clear(row, 7, row, 70);
      const ended = await read(deckFields(fresh, row, true));
      if (ended !== "Esc" && fresh.deck) {
        db.decks.push(fresh);
        save();
        await deckBuild(fresh, "Building");
      }
      browse.goTop();
    } else if (!deck) {
      continue;
    } else if (key === "V" || key === "Enter") {
      press(7, "View");
      await sleep(200);
      await sizeWarning(deck);
      await deckBuild(deck, "Viewing");
    } else if (key === "E") {
      press(20, "Edit");
      browse.dim();
      const ended = await read(deckFields(deck, browse.r1 + browse.row, false));
      save();
      if (ended !== "Esc") await deckBuild(deck, "Editing");
      browse.goTo(browse.list().indexOf(deck));
    } else if (key === "K" || key === "Del") {
      press(27, "Kill");
      scr.setColor(C.ALT);
      zbox(11, 21, 13, 57, C.BK2, false);
      scr.say(12, 23, "Shall I KILL this deck?     /    ");
      if (await yesNo(12, 47, 53)) {
        db.decks = db.decks.filter((d) => d !== deck);
        db.links = db.links.filter((k) => k.deck !== deck.number);
        save();
      }
    } else if (key === "S") {
      press(34, "Statistics");
      await sleep(200);
      await sizeWarning(deck);
      await deckStats(deck);
    } else if (key === "R") {
      press(47, "Random Drawing");
      await randomDrawing(deck);
    }
    scr.restoreScreen(saved);
  }
}

async function randomDrawing(deck) {
  let count = 8;
  scr.setColor(C.ALT);
  zbox(11, 18, 13, 60, C.BK2, false);
  scr.say(12, 20, "How many cards do you want to draw?");
  const key = await read([{ row: 12, col: 56, type: "N", width: 3, blankZero: true, value: () => count, set: (v) => { count = v; } }]);
  if (key === "Esc" || !count) return;
  if (count <= deckLinks(deck.number).reduce((sum, k) => sum + k.qty, 0)) await deckDraw(deck, count);
  else await message(11, 11, 16, 67, 13, "Sorry : You don't have that many cards in this deck.", 38);
}
