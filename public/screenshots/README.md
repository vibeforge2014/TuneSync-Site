# Screenshots

This folder holds the iOS screenshots referenced by the site, captured on the
iPhone 17 simulator (iOS 27.3) at 1206 × 2622 (dark appearance, 9:41 status bar),
December 2026.

`en/` holds the English UI and `zh-CN/` the Simplified Chinese UI. They are WebP
(quality 90): the painted covers make PNGs of 2–3 MB each.

The UI is the real app. The library in it is a demo catalog of public-domain
works with public-domain paintings as covers — the same songs as the homepage
(see "Demo album covers" in `IMAGES.md`). The take and its waveform are generated.

## Scene → filename mapping

| Capture                | `en/` and `zh-CN/` filename      | Where it appears                             |
| ---------------------- | -------------------------------- | -------------------------------------------- |
| `08Home`               | `home.webp`                      | Hero                                         |
| `09Shelf`              | `library.webp`                   | `/features`, `/docs/library`, `/docs/discovery`, `/docs/metadata` |
| `01Library`            | `search.webp`                    | Spare                                        |
| `02Sources`            | `sources.webp`, `settings.webp`  | Sources chapter, `/docs/getting-started`, `/docs/settings` |
| `03Player`             | `player.webp`                    | Hero (back phone), playback chapter, `/docs/player` |
| `04Lyrics`             | `lyrics.webp`                    | Lyrics chapter, `/docs/lyrics`               |
| `06Recording`          | `recording.webp`                 | Sing & record chapter, `/docs/karaoke`       |
| `05Studio`             | `recording-studio.webp`          | Audio Studio chapter, `/docs/recording-studio` |
| `07RecordingPlayback`  | `take-playback.webp`             | Play-it-back chapter                         |

Re-capture with `StoreScreenshotCaptureUITests` (`testCaptureChinese`,
`testCaptureEnglish`) in `ios-native/TuneSync`. Before the run, write
the demo catalog with `python3 scripts/store-catalog.py <folder>` and copy
`store-catalog-zh.json` / `store-catalog-en.json` into the app container's `tmp/`;
the format is `TuneSync/App/StoreCaptureCatalog.swift`. Without that file the app
falls back to its built-in demo songs. Then convert each capture:

```bash
cwebp -q 90 -sharp_yuv 08Home.png -o home.webp
```

Older top-level shots, no longer referenced by any page:

| File                        | Source scene (zh-Hans)        | Where it appears       |
| --------------------------- | ----------------------------- | ---------------------- |
| `player-lyrics.png`         | `03Player.png`                | `/docs/player`         |
| `karaoke.png`               | `06Recording.png`             | `/docs/karaoke`        |
| `lyrics.png`                | `04Lyrics.png`                | `/docs/lyrics`         |
| `getting-started.png`       | `02Sources.png`               | `/docs/getting-started`|

`ai-dj.png`, `metadata.png`, `discovery.png` and `getting-started-dark.png`
are older doc-only captures of screens that were not part of the November 2026
capture. They are not used by the landing page or `/features`; replace them
when fresh captures of those exact screens are available.

## Capture tips

- Capture on the **iPhone 17** simulator.
- Keep the native portrait aspect ratio; the source shots are `1206 × 2622`.
- Keep the status bar visible for authenticity. The phone frame
  draws its own bezel, so don't pre-mask the notch.
- Use the uncomposed `_source/.../phone/` captures, **not** the composed
  `fastlane/screenshots-v2/` posters: the latter already contain marketing
  headlines and would collide with the site's own titles inside the phone frame.
- For dark mode variants, append `-dark` and wire up conditional rendering in
  `PhoneMockup.tsx`.

## How placeholders work

`PhoneMockup` and `ShowcaseSection` accept a `screenshot` prop. When the
prop is omitted, a placeholder gradient is shown. To enable a real image,
pass the filename, e.g.:

```tsx
<ShowcaseSection screenshot="player-lyrics.png" ... />
```
