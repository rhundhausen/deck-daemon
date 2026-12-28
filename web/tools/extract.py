"""Extract the font, databases and artwork of Deck Daemon 1.2 for the web version.

Reads releases/dos/deck daemon/v1.2 and writes into web/assets and web/static.
The output is committed, so this only needs to run again if the extraction changes.

    pip install unicorn pillow fonttools brotli
    python web/tools/extract.py
"""
import base64
import json
import struct
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from PIL import Image
from unicorn import UC_ARCH_X86, UC_HOOK_INSN, UC_HOOK_INTR, UC_MODE_16, Uc
from unicorn import x86_const as x86

WEB = Path(__file__).resolve().parent.parent
REPO = WEB.parent
SRC = REPO / "releases" / "dos" / "deck daemon" / "v1.2"
OWNER_DECK = "Steve's Killer Deck"  # a tester's leftover, not a shipped sample

CONTROL = "\0☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼"
CP437 = CONTROL + "".join(bytes([c]).decode("cp437") for c in range(32, 127)) + "⌂"
CP437 += "".join(bytes([c]).decode("cp437") for c in range(128, 256))


def capture_font():
    """Run FONT.EXE in an emulated 8086 and read the glyphs it loads into VGA plane 2."""
    exe = (SRC / "FONT.EXE").read_bytes()
    head = struct.unpack("<14H", exe[:28])
    last, pages, relocs, paras = head[1:5]
    ss, sp, _, ip, cs, table = head[7:13]
    size = (pages - 1) * 512 + last if last else pages * 512
    image = bytearray(exe[paras * 16:size])
    base = 0x1000
    for i in range(relocs):
        off, seg = struct.unpack_from("<HH", exe, table + i * 4)
        at = seg * 16 + off
        value = struct.unpack_from("<H", image, at)[0]
        struct.pack_into("<H", image, at, (value + base) & 0xFFFF)

    cpu = Uc(UC_ARCH_X86, UC_MODE_16)
    cpu.mem_map(0, 0x110000)
    cpu.mem_write(base * 16, bytes(image))
    for reg, value in (
        (x86.UC_X86_REG_CS, base + cs), (x86.UC_X86_REG_SS, base + ss),
        (x86.UC_X86_REG_DS, base - 16), (x86.UC_X86_REG_ES, base - 16),
        (x86.UC_X86_REG_SP, sp),
    ):
        cpu.reg_write(reg, value)

    def interrupt(uc, number, _):
        if number == 0x21 and uc.reg_read(x86.UC_X86_REG_AX) >> 8 == 0x4C:
            uc.emu_stop()

    cpu.hook_add(UC_HOOK_INTR, interrupt)
    cpu.hook_add(UC_HOOK_INSN, lambda *a: None, None, 1, 0, x86.UC_X86_INS_OUT)
    cpu.hook_add(UC_HOOK_INSN, lambda *a: 0, None, 1, 0, x86.UC_X86_INS_IN)
    cpu.emu_start((base + cs) * 16 + ip, 0x109000, count=20_000_000)
    vram = cpu.mem_read(0xA0000, 0x2000)
    font = b"".join(bytes(vram[c * 32:c * 32 + 16]) for c in range(256))
    assert any(font), "FONT.EXE did not load any glyphs"
    return font


def nine_wide(font, code):
    """Rows of 9 pixels: VGA repeats column 8 into column 9 for codes C0 to DF."""
    for row in font[code * 16:code * 16 + 16]:
        bits = [row >> (7 - x) & 1 for x in range(8)]
        yield bits + [bits[7] if 0xC0 <= code <= 0xDF else 0]


def write_webfont(font, out):
    """Trace every pixel into an outline so ordinary page text can use the font."""
    px, baseline = 64, 12
    names, cmap, glyphs = [".notdef"], {}, {".notdef": TTGlyphPen(None).glyph()}
    for code, char in enumerate(CP437):
        if code == 0:
            continue
        name = f"c{code:02X}"
        pen = TTGlyphPen(None)
        for y, bits in enumerate(nine_wide(font, code)):
            x = 0
            while x < 9:
                if not bits[x]:
                    x += 1
                    continue
                start = x
                while x < 9 and bits[x]:
                    x += 1
                top, bottom = (baseline - y) * px, (baseline - y - 1) * px
                pen.moveTo((start * px, bottom))
                pen.lineTo((start * px, top))
                pen.lineTo((x * px, top))
                pen.lineTo((x * px, bottom))
                pen.closePath()
        names.append(name)
        cmap[ord(char)] = name
        glyphs[name] = pen.glyph()
    fb = FontBuilder(16 * px, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    table = fb.font["glyf"]
    fb.setupHorizontalMetrics({n: (9 * px, getattr(table[n], "xMin", 0)) for n in names})
    fb.setupHorizontalHeader(ascent=baseline * px, descent=-4 * px)
    fb.setupNameTable({"familyName": "Deck Daemon", "styleName": "Regular"})
    fb.setupOS2(sTypoAscender=baseline * px, sTypoDescender=-4 * px, sTypoLineGap=0,
                usWinAscent=baseline * px, usWinDescent=4 * px)
    fb.setupPost(isFixedPitch=1)
    fb.font.flavor = "woff2"
    fb.save(out)


def write_brick(font, out):
    """The wall behind every window is glyph DB in bright blue on black."""
    im = Image.new("RGB", (9, 16))
    for y, bits in enumerate(nine_wide(font, 0xDB)):
        for x, bit in enumerate(bits):
            im.putpixel((x, y), (0x55, 0x55, 0xFF) if bit else (0, 0, 0))
    im.save(out, optimize=True)


def read_dbf(name):
    raw = (SRC / name).read_bytes()
    count, header, length = struct.unpack("<IHH", raw[4:12])
    fields, at = [], 32
    while raw[at] != 0x0D:
        fields.append((raw[at:at + 11].split(b"\0")[0].decode(), chr(raw[at + 11]), raw[at + 16]))
        at += 32
    for i in range(count):
        record = raw[header + i * length:header + (i + 1) * length]
        if record[:1] == b"*":
            continue
        at, row = 1, {}
        for field, kind, width in fields:
            text = record[at:at + width].decode("cp437")
            at += width
            row[field] = float(text.strip() or 0) if kind == "N" else text.rstrip()
        yield row


def shipped_data():
    """The 1.2 databases without the previous owner's name, quantities and own deck."""
    cards = []
    for c in read_dbf("DAEMON1.DD"):
        flags = c["FLAGS"].ljust(4)[:3] + " "
        cards.append([c["SERIES"], c["CARD"], c["COLOR"], c["TYPE"], flags, c["COST"],
                      c["ARTIST"], c["DESC"], int(c["REFERENCE"])])
    support = [[s["TYPE"], s["SHORT"], s["NAME"]] for s in read_dbf("DAEMON2.DD")]
    decks, keep = [], set()
    for d in read_dbf("DAEMON3.DD"):
        if d["DECK"] == OWNER_DECK:
            continue
        keep.add(int(d["NUMBER"]))
        decks.append([int(d["NUMBER"]), d["DECK"], d["TYPE"], int(d["COUNT"]), int(d["CARDS"]),
                      int(d["WINS"]), int(d["LOSSES"])])
    links = [[int(k["DECK"]), int(k["CARD"]), int(k["QUANTITY"])]
             for k in read_dbf("DAEMON4.DD") if int(k["DECK"]) in keep]
    return {"cards": cards, "support": support, "decks": decks, "links": links}


def main():
    assets = WEB / "assets"
    font = capture_font()
    write_webfont(font, assets / "fonts" / "deck-daemon.woff2")
    write_brick(font, assets / "img" / "brick.png")
    Image.open(SRC / "DAEMON.PCX").save(assets / "img" / "title.png", optimize=True)
    # The icon has a solid white background and no white inside the card, so white becomes transparent.
    icon = Image.open(SRC / "DAEMON.ICO").convert("RGBA")
    icon.putdata([(0, 0, 0, 0) if px[:3] == (255, 255, 255) else px for px in icon.getdata()])
    icon.save(WEB / "static" / "favicon.ico", sizes=[icon.size])
    data = shipped_data()
    data["font"] = base64.b64encode(font).decode()
    (assets / "data" / "daemon.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print({k: len(v) for k, v in data.items()})


if __name__ == "__main__":
    main()
