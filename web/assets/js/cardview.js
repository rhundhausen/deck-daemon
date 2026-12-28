// CARD_VIEW(): the grey card window.
import * as scr from "./screen.js";
import { C, noComma, options, pause } from "./widgets.js";
import { flag, seriesName } from "./db.js";

const RARITY = { R: "Rare", U: "Uncommon", C: "Common" };
const CONDITION = {
  M: "Mint Condition", N: "Near-Mint Condition", L: "Light Use Condition", H: "Heavy Use Condition",
};

/** `reference` is the number shown at the bottom; a random draw shows the draw number. */
export async function cardView(card, reference = card.ref) {
  const right = (row, text) => scr.say(row, 62 - text.length, text);
  scr.setColor(C.CRD1);
  scr.clear(2, 14, 22, 64);
  if (options.color) {
    scr.say(2, 65, "▀", C.BK2);
    scr.setColor(C.SHAD);
    scr.clear(3, 65, 22, 65);
    scr.say(23, 4, "▄".repeat(51), C.BK1);
  }
  scr.setColor(C.CRD1);
  scr.frame(2, 15, 22, 63, scr.DOUBLE);
  scr.setColor(C.CRD2);
  scr.frame(6, 17, 14, 61, scr.SINGLE);
  scr.frame(16, 17, 21, 61, scr.SINGLE);
  scr.say(6, 33, " Description ");
  scr.say(16, 27, " Collector's Information ");

  if (flag(card, 2) === "B") scr.say(2, 36, " Banned ", C.CRD4);
  if (flag(card, 2) === "R") scr.say(2, 34, " Restricted ", C.CRD4);

  scr.setColor(C.CRD3);
  const rarity = RARITY[flag(card, 0)];
  if (rarity) scr.say(2, 61 - rarity.length, ` ${rarity} `);
  scr.say(3, 17, card.card);
  right(3, card.color);
  scr.say(4, 17, card.type);
  right(4, card.cost);
  scr.say(5, 17, seriesName(card.series));
  const condition = CONDITION[flag(card, 1)];
  if (condition) right(5, condition);

  // The original breaks a line at the first space after 32 characters.
  let line = "";
  let row = 7;
  for (const ch of card.desc.trim()) {
    if (ch === " " && line.length > 32) {
      scr.say(row++, 19, line);
      line = "";
    } else if (line || ch !== " ") {
      line += ch;
    }
  }
  if (line) scr.say(row, 19, line);

  if (card.artist) {
    scr.say(15, Math.floor(35 - card.artist.length / 2), `Artist : ${noComma(card.artist)}`, C.CRD5);
  }
  scr.say(17, 19, card.qty < 1 ? "You do not have this card"
    : card.qty === 1 ? "You have this card" : `You have ${card.qty} of this card`);
  if (flag(card, 3) === "T") scr.say(18, 19, "Card is Available for trade");
  scr.say(19, 19, deal(card.buyFrom, card.buyPrice, "Traded from", "Bought from", "You paid"));
  scr.say(20, 19, deal(card.soldTo, card.soldPrice, "Traded to", "Sold to", "You were paid"));

  scr.say(22, 17, ` ${reference} `, C.CRD1);
  await pause(22, 37);
}

function deal(who, price, traded, paid, alone) {
  const amount = `$ ${price.toFixed(2)}`;
  if (!who) return price ? `${alone} ${amount} for this card.` : "";
  return price ? `${paid} ${noComma(who)} for ${amount}` : `${traded} ${noComma(who)}`;
}
