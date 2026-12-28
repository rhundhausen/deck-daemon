---
title: About Deck Daemon
description: The story of Deck Daemon, a 1994 DOS program for Magic card collectors, and how to use this web version.
layout: page
---

Deck Daemon tracked Magic: The Gathering® collections and decks on DOS PCs. Richard Hundhausen began it in 1993, wrote it in CA-Clipper, and published it through Bard's Quest Software, Inc. of Boise, Idaho. The first ad ran in The Duelist #2.

This site is version 1.2, rebuilt for the browser from the original source code. The lettering is the program's own font, taken from the FONT.EXE that shipped with it.

{{< splashes >}}

## Getting around

Press the first letter of a command, or click it. Clicking a line selects it, and clicking it again opens it.

| Key | What it does |
| --- | --- |
| Arrows, PgUp, PgDn, Home, End | Move through a list |
| Enter | View the current card or deck |
| + and - | Change how many you own, or how many are in the deck |
| 0 to 9 | Type a quantity in the card list |
| O or Tab | Sort by series, name, color, type, or series and color |
| M then L | Locate a card by name |
| Esc | Go back |

In the deck builder, click a line twice to add a card and right-click it to remove one. Any letter starts a search.

Quitting drops you at a DOS prompt. Type `DAEMON` to start again, with any of the original options `BW`, `NOTITLE`, `NOBUTTONS` or `INVENTORY`.

## Your collection

Everything you enter is saved in this browser, on this device. Your cards and decks are never sent anywhere, and clearing your browser's site data erases it.

{{< erase >}}

## What is different

- Printer sends the listing to your browser's print window, whichever port you pick. File downloads it.
- The card list starts empty. The copy in the archive still held a previous owner's quantities.
- The command-line options for old video cards, mice and memory are gone.

## The rest of the story

- [The Deck Daemon](https://accentient.com/blog/the-deck-daemon), Richard's blog post
- [The archive on GitHub](https://github.com/rhundhausen/deck-daemon), with the original programs and source code for DOS and Windows

## Credits and notices

Version 1.2 was developed by Richard Hundhausen, with technical help from Aaron Detmar, Dave Jordan, Joel Lytle, Jon Beck, Tom Gilmore, Ed Willis and Jake Miller. Brian Jackson drew the title artwork, and S. Mike Pavelec handled security.

Magic: The Gathering card names, card text, set names and trademarks belong to Wizards of the Coast LLC. Deck Daemon was never affiliated with or endorsed by Wizards of the Coast. The program's data and artwork are shown here for historical preservation and remain the property of their owners. The code of this web version is in the public domain under the [Unlicense](https://unlicense.org/). The original DOS and Windows source code is copyrighted by Bard's Quest Software, Inc. and released under the MIT License. The [notice](https://github.com/rhundhausen/deck-daemon/blob/main/NOTICE) in the archive has the details, including how to ask for something to be removed.
