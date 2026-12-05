# Rhythm Forge Poster Studio

Turn the Rhythm Forge (RF) app in the current workspace into a **1920×1080 (16:9)** launch poster.

The composition pairs DeepSeek's site-style whitespace with the game's Deep Sea Whale gameplay card: a large title, version pill, one-sentence release subtitle, feature chips and six keycaps on the left; a 3D six-lane rhythm highway with judgement line, PERFECT+, COMBO and vertical theme type on the right. Every piece of copy is read from the app, not hard-coded.

## What it reads

| Source | Used for |
| --- | --- |
| `RF_VERSION` in `index.html` | version and footer |
| `<html data-theme="…">` + `:root[data-theme="…"]` | active theme id, accent/panel/text colors |
| `data-theme-btn` label | human theme name, e.g. "深海鲸歌" |
| current-version changelog in `README.md` | one-sentence subtitle, feature chips, release date |
| control keys in `README.md` | keycaps `S D F J K L` |
| `Develop by …` credit | footer team name |

If README is missing, the poster still renders from the HTML title and default theme palette. If the changelog has no matching version, extraction falls back to the top of the README.

## Usage

Ask in chat:

> Use `rf_poster` to generate a v0.4.0 poster for the current RF app.

Or pass options:

- `appDir` — RF app folder; defaults to the session working directory. Relative paths resolve from it.
- `outDir` — output folder; defaults to `<appDir>/posters`. Relative paths resolve from `appDir`.
- `title` — overrides the game name.
- `subtitle` — overrides the one-sentence release line.

Open `posters/rhythm-forge-v0.4.0-poster.html` and click **下载 PNG** to export the 1920×1080 raster. The SVG is already 1920×1080 and can be used directly.

## Output

```
posters/
  rhythm-forge-v0.4.0-poster.svg    # deterministic vector poster, 1920×1080
  rhythm-forge-v0.4.0-poster.html   # preview + one-click PNG export
```

## Design constraints

- No network, no bundled images or fonts; Chinese uses the system UI font (Microsoft YaHei / PingFang SC), English uses Segoe UI.
- Reads app files only; writes nothing outside `outDir`.
- Deterministic: the same input produces the same SVG, which keeps diffs and visual regressions meaningful.
- The dark card follows the app's active accent color, so switching to the "霓虹" theme recolors the mint highlights automatically.
