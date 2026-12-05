# dsh-rf-poster

DSH host-only bundle that generates a 16:9 **Rhythm Forge** launch poster from the live app in the current workspace.

The poster is a deterministic 1920×1080 SVG (no canvas, no network, no image dependencies) plus an HTML preview with a one-click PNG export. It reads the app's version, active theme, changelog highlights, key layout and team credit at generation time.

## Install

From a checkout of this folder:

```text
plugin_manager action: install_bundle  target: <absolute path to rf-poster-studio>
```

Or in the desktop app: **Plugins → Add plugin → local directory** and pick this folder. The bundle uses the `rf-poster` patch id and registers one host tool, `rf_poster`.

## Use

```text
rf_poster({ appDir: "C:/path/to/rhythm-forge" })
```

Defaults: `appDir` is the calling session's working directory, `outDir` is `<appDir>/posters`. Optional `title` / `subtitle` overrides are available for campaign variants.

Output:

```
posters/rhythm-forge-v0.4.0-poster.svg
posters/rhythm-forge-v0.4.0-poster.html
```

Open the HTML and click **下载 PNG** to rasterise at 1920×1080.

## Layout

```
index.js              host entry; thin tool wrapper around extract + render
lib/app-info.js       reads index.html + README.md and derives all copy/theme data
lib/render.js         deterministic SVG poster + HTML exporter
scripts/generate.mjs  local CLI, used for visual checks without the host
locale/{zh,en}.json   plugin display metadata
detail/               plugin detail pages
cordis.patch.yml      bundle patch: inserts the rf-poster row
```

## Local preview

```text
node scripts/generate.mjs <appDir> <outDir>
```

The script prints the extracted title/version/theme/subtitle and writes the same two files the tool writes.

## Design notes

- Light canvas (`#f7f9ff`) with a DeepSeek-style large grotesque, blue accent (`#4d6bfe`) and rounded pills.
- Dark RF card built from the app's own theme tokens; mint/pink/gold notes, 3D six-lane perspective, judgement line, PERFECT+ HUD.
- Poster copy is derived from the app: the title is the game name, the subtitle is the current version's headline updates.
- Only `outDir` is written; app files are opened read-only.

## Requirements

Node ≥ 20. The host provides `@deepseek-ai/dsh-tools` as a peer dependency.
