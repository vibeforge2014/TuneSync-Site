# Screenshots

This folder holds the iOS screenshots referenced by the site, captured on the
iPhone 17 simulator at 1206 × 2622 (dark appearance, 9:41 status bar).

Most locale shots now come from a **real library** — a WebDAV NAS already
indexed in the persistent Simulator (≈2,900 tracks) — via the opt-in
`RealLibraryCaptureUITests` in `ios-native/TuneSync/TuneSyncUITests/`. Lyrics on
those shots are fetched live by the app. Audio Studio and take playback still use
the earlier demo-library capture: a Simulator microphone only records silence,
so a real take has to be sung on a device first.

`en/` holds the English UI and `zh-CN/` the Simplified Chinese UI.

## Scene → filename mapping

| Capture (test method)                 | `en/` and `zh-CN/` filename             | Where it appears                        | Source       |
| ------------------------------------- | --------------------------------------- | --------------------------------------- | ------------ |
| Home tab (`testCaptureBrowse`)        | `home.png`                              | Hero                                    | Real library |
| Library overview (`testCaptureBrowse`)| `library.png`, `search.png`             | `/docs/library`, `/docs/discovery`      | Real library |
| Add server (`testCaptureSources`)     | `sources.png`, `settings.png`           | Sources chapter, `/docs/settings`       | Real app UI  |
| Player (`testCapturePlayerAndLyrics`) | `player.png`                            | Hero (back phone), playback chapter     | Real library |
| Lyrics (`testCapturePlayerAndLyrics`) | `lyrics.png`                            | Lyrics & karaoke chapter                | Real library |
| Sing mode (`testCaptureKaraoke`)      | `recording.png`                         | Sing & record chapter                   | Real library |
| Audio Studio                          | `recording-studio.png`                  | Audio Studio chapter                    | Demo library |
| Take playback                         | `take-playback.png`                     | Play-it-back chapter                    | Demo library |

Re-capture (Simulator must already have the library indexed):

```bash
TEST_RUNNER_REAL_CAPTURE=1 TEST_RUNNER_REAL_CAPTURE_LANG=zh-Hans \
TEST_RUNNER_REAL_CAPTURE_SONG="唯一" TEST_RUNNER_REAL_CAPTURE_DIR=/path/to/out \
xcodebuild test-without-building -xctestrun <…>.xctestrun \
  -destination 'platform=iOS Simulator,name=iPhone 17' -parallel-testing-enabled NO \
  -only-testing:TuneSyncUITests/RealLibraryCaptureUITests
```

Shared top-level shots used by the docs:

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

- Capture on the **iPhone 17** simulator in persistent mode.
- Keep the native portrait aspect ratio; the source shots are `1206 × 2622`.
- Export as PNG with the status bar visible for authenticity. The phone frame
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
