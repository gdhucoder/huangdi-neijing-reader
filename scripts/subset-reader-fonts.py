"""Build the three local WOFF2 files from Google Fonts originals (see README)."""
import json
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
BOOKS = ROOT / "public/books"
DEST = ROOT / "src/assets/fonts"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def generate(source, name, chars, weight=None):
    font = TTFont(source, recalcTimestamp=False)
    letters = {ord(char) for char in chars if not char.isspace()}
    missing = letters.difference(font.getBestCmap())
    if missing:
        raise ValueError(f"{name} 缺少字形 {''.join(map(chr, sorted(missing)))}")
    options = subset.Options()
    options.hinting = False
    options.layout_features = []
    selection = subset.Subsetter(options)
    selection.populate(unicodes=letters)
    selection.subset(font)
    if weight:
        instantiateVariableFont(font, {"wght": weight}, inplace=True)
    font.flavor = "woff2"
    output = DEST / (name + ".woff2")
    font.save(output)
    print(name, len(letters), "glyphs,", output.stat().st_size, "bytes")


if __name__ == "__main__":
    serif, brush = sys.argv[1:]
    signatures = set("经典诵读古")
    headings = set("经典诵读我的书架篇章目录章节阅读设置继续关于本项目内容说明暂时无法打开第段0123456789")
    body = set()
    for entry in read(BOOKS / "catalog.json")["books"]:
        signatures.update(entry["title"])
        folder = BOOKS / entry["path"]
        for item in read(folder / "book.json")["chapters"]:
            chapter = read(folder / item["content"])
            headings.update(chapter["title"])
            for segment in chapter["segments"]:
                headings.update(segment.get("illustration", {}).get("title", ""))
                body.update(segment["text"])
    DEST.mkdir(parents=True, exist_ok=True)
    generate(brush, "brush", signatures)
    generate(serif, "titles", headings | signatures, 620)
    generate(serif, "classics", body, 475)
