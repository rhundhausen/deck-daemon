# Deck Daemon 1.2 for the web

A [Hugo](https://gohugo.io/) site that runs the DOS version of Deck Daemon in the browser. It is a port of [`src/dos/daemon.prg`](../src/dos/daemon.prg) to plain JavaScript: the same 80x25 screens, menus, keys and mouse zones, drawn on a canvas with the program's own font.

## Run it

You need Hugo 0.162 or later. There is nothing else to install.

```
cd web
hugo server
```

`hugo --minify` writes the finished site to `web/public/`. All links are relative, so it works at the root of a domain or in a subfolder.

Add `?run=NOTITLE` to the address to skip the title screen. It takes the same options as the `DAEMON` command: `BW`, `NOTITLE`, `NOBUTTONS` and `INVENTORY`.

## Deploy it

The site is live at <https://deckdaemon.accentient.com>, served by Cloudflare Workers static assets. `wrangler.toml` holds the settings, including the custom domain. Pushing a change in `web/` to `main` deploys it through `.github/workflows/deploy-to-cloudflare.yml`, which needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

To deploy by hand, run `npx wrangler deploy` in `web/`. It builds the site into `web/dist/` first.

## Layout

| Path | Contents |
| --- | --- |
| `assets/js/screen.js` | The text screen: characters, colors, cursor and drawing |
| `assets/js/input.js` | Keyboard, mouse, touch and speaker |
| `assets/js/widgets.js` | The Clipper and dCLIP pieces: boxes, menus, `TBROWSE`, `READ` |
| `assets/js/db.js` | The databases, saved in the visitor's browser with `localStorage` |
| `assets/js/cards.js`, `cardview.js`, `cardedit.js`, `support.js`, `decks.js`, `reports.js` | The screens, named after the functions in `daemon.prg` |
| `assets/data/`, `assets/img/`, `assets/fonts/` | Files extracted from the 1.2 release |
| `tools/extract.py` | Regenerates those files |

## Where the data comes from

`tools/extract.py` reads `releases/dos/deck daemon/v1.2/`:

- **Font:** `FONT.EXE` is compressed, so the script runs it in an emulated 8086 and captures the 256 characters it loads into video memory. They are used directly on the canvas and traced into a web font for the About page.
- **Databases:** cards, support tables and sample decks from the `.DD` files. The previous owner's name, quantities and personal deck are left out.
- **Artwork:** the title screen from `DAEMON.PCX` and the icon.

The output is committed, so the script only needs to run again if the extraction changes.

## Differences from the original

- Printer opens the browser's print window, and File downloads a text file.
- View Graphic always reports that no image was found, because no card images shipped with the program.
- `CGA`, `NOFONT`, `NOMOUSE`, `FASTMOUSE` and `LOWMEMORY` are not supported.
- A few small fixes: page numbers advance in every report, a card you sold without naming a buyer reads "You were paid" instead of "You paid", and adding an artist or dealer selects it.

## License

The code and documentation in `web/` are released into the public domain under the [Unlicense](../LICENSE). The extracted data, font and artwork are not: they remain the property of their owners. See [NOTICE](../NOTICE).
