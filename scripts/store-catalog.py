#!/usr/bin/env python3
"""Write store-catalog-{zh,en}.json: the site's demo songs in the format the app's
StoreScreenshotCaptureUITests loads (see public/screenshots/README.md). macOS only (sips).

    python3 scripts/store-catalog.py <output folder>
"""
import base64, json, re, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1])
GENRES = {"zh": ("歌曲", "古典", "民乐"), "en": ("Song", "Classical", "Folk")}
# (first line, seconds per line, start of the repeat); the player opens at the first line after 0:40.
TIMING = {"zh": (14, 6.5, 78), "en": (12, 9.4, 104)}

sleeves = {
    name: (int(year), [int(m) * 60 + int(s) for m, s in re.findall(r'"(\d+):(\d+)"', times)])
    for name, year, times in re.findall(
        r'^  "?([\w-]+)"?: \{ year: (\d+).*durations: \[(.*?)\]',
        (ROOT / "src/components/marketing/albums.ts").read_text(), re.M)
}


def cover(name):
    with tempfile.TemporaryDirectory() as tmp:
        jpg = Path(tmp) / "cover.jpg"
        subprocess.run(["sips", "-s", "format", "jpeg", ROOT / f"public/covers/{name}.webp", "--out", jpg],
                       check=True, capture_output=True)
        return base64.b64encode(jpg.read_bytes()).decode()


for lang, locale in (("zh", "zh-CN"), ("en", "en")):
    home = json.loads((ROOT / f"i18n/messages/{locale}.json").read_text())["home"]
    song, classical, folk = GENRES[lang]
    albums = []
    for i, a in enumerate(home["crate"]["albums"]):
        year, durations = sleeves[a["cover"]]
        genre = song if i == 0 else folk if a["cover"] in ("guqin", "greensleeves") else classical
        albums.append({
            "title": a["title"], "artist": a["artist"], "year": year, "cover": cover(a["cover"]),
            "songs": [{"title": t, "number": n + 1, "duration": durations[n], "genre": genre}
                      for n, t in enumerate(a["tracks"])],
        })
    first, step, repeat = TIMING[lang]
    lines = [{"time": start + step * i, "text": text}
             for start in (first, repeat) for i, text in enumerate(home["live"]["lines"])]
    lyrics = json.dumps({"version": 2, "kind": "synced", "lines": lines, "source": "Public domain"}, ensure_ascii=False)
    (OUT / f"store-catalog-{lang}.json").write_text(json.dumps({
        "albums": albums, "lyrics": base64.b64encode(lyrics.encode()).decode(), "featured": home["live"]["song"],
    }, ensure_ascii=False))
