// The four databases, kept in the visitor's own browser.
const KEY = "deck-daemon-1.2";

const CARD = ["series", "card", "color", "type", "flags", "cost", "artist", "desc", "ref",
  "updated", "qty", "buyFrom", "buyPrice", "soldTo", "soldPrice"];
const FRESH = { updated: false, qty: 0, buyFrom: "", buyPrice: 0, soldTo: "", soldPrice: 0 };
const SUPPORT = ["kind", "short", "name"];
const DECK = ["number", "deck", "type", "count", "cards", "wins", "losses"];
const LINK = ["deck", "card", "qty"];

export const db = { info: {}, cards: [], support: [], decks: [], links: [] };

const pack = (fields, rows) => rows.map((row) => fields.map((f) => row[f]));
const unpack = (fields, rows) => rows.map((row) => Object.fromEntries(row.map((v, i) => [fields[i], v])));

function load(data) {
  db.info = data.info ?? {
    name: "", address: "", city: "", state: "", zip: "", phone: "",
    heading: "My Card Collection", spent: 0, worth: 0,
  };
  db.cards = unpack(CARD, data.cards).map((c) => ({ ...FRESH, ...c }));
  db.support = unpack(SUPPORT, data.support);
  db.decks = unpack(DECK, data.decks);
  db.links = unpack(LINK, data.links);
  changed();
}

/** Open the visitor's saved databases, or the ones that shipped with 1.2. */
export function openDatabases(shipped) {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      load(JSON.parse(saved));
      return;
    }
  } catch (error) {
    console.warn("Deck Daemon: saved databases could not be read, starting fresh.", error);
  }
  load(shipped);
}

let timer = 0;
/** Returns false when the browser refuses to store the data. */
export function flush() {
  clearTimeout(timer);
  if (!timer) return true;
  timer = 0;
  try {
    localStorage.setItem(KEY, JSON.stringify({
      info: db.info,
      cards: pack(CARD, db.cards),
      support: pack(SUPPORT, db.support),
      decks: pack(DECK, db.decks),
      links: pack(LINK, db.links),
    }));
    return true;
  } catch (error) {
    console.warn("Deck Daemon: changes could not be saved.", error);
    window.dispatchEvent(new Event("deck-daemon-unsaved"));
    return false;
  }
}

/** Call after any change that should be kept. */
export function save() {
  changed();
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
}

const sorted = new Map();
export const changed = () => sorted.clear();

function order(name, rows, key) {
  if (!sorted.has(name)) {
    sorted.set(name, rows.map((row) => [key(row).toUpperCase(), row])
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, row]) => row));
  }
  return sorted.get(name);
}

const p = (text, width) => text.padEnd(width);
/** The five index files of DAEMON1.DD. */
export const KEYS = {
  1: (c) => p(c.series, 4) + p(c.card, 30),
  2: (c) => p(c.card, 30) + p(c.series, 4),
  3: (c) => p(c.color, 5) + p(c.series, 4) + p(c.card, 30),
  4: (c) => p(c.type, 20) + p(c.series, 4) + p(c.card, 30),
  5: (c) => p(c.series, 4) + p(c.color, 5) + p(c.card, 30),
};
export const cardsBy = (n) => order(`cards${n}`, db.cards, KEYS[n]);
export const supportFor = (kind) => order("support", db.support, (s) => s.kind + p(s.name, 20))
  .filter((s) => s.kind === kind);
export const decksByName = () => order("decks", db.decks, (d) => p(d.deck, 20));

/** SEEK with SOFTSEEK on: the first card at or after the text, or -1 past the end. */
export function seek(n, text) {
  const want = text.trimEnd().toUpperCase();
  return cardsBy(n).findIndex((c) => KEYS[n](c).toUpperCase() >= want);
}

export const nextReference = () => Math.max(0, ...db.cards.map((c) => c.ref)) + 1;
export const seriesName = (short) =>
  supportFor("S").findLast((s) => s.short === short)?.name ?? short;

export const deckLinks = (number) => db.links.filter((k) => k.deck === number && k.qty > 0);
export const linkQty = (number, ref) => db.links.find((k) => k.deck === number && k.card === ref)?.qty ?? 0;
export function setLink(number, ref, qty) {
  const link = db.links.find((k) => k.deck === number && k.card === ref);
  if (link) link.qty = qty;
  else db.links.push({ deck: number, card: ref, qty });
}

/** Flag positions: rarity, condition, tournament class, open for trade. */
export const flag = (card, at) => p(card.flags, 4)[at];
export function setFlag(card, at, value) {
  const flags = [...p(card.flags, 4)];
  flags[at] = value;
  card.flags = flags.join("");
}
