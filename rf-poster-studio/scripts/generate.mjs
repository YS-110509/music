#!/usr/bin/env node
/**
 * Standalone CLI for the same renderer the DSH tool uses.
 *
 *   node scripts/generate.mjs [appDir] [outDir]
 *
 * Defaults: appDir = current directory, outDir = <appDir>/posters
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { extractAppInfo } from '../lib/app-info.js';
import { renderHtml, renderPoster } from '../lib/render.js';

const appDir = resolve(process.argv[2] || process.cwd());
const outDir = resolve(process.argv[3] || join(appDir, 'posters'));
const data = extractAppInfo(appDir);
const svg = renderPoster(data);
const html = renderHtml(svg, data);

mkdirSync(outDir, { recursive: true });
const svgPath = join(outDir, `${data.slug}.svg`);
const htmlPath = join(outDir, `${data.slug}.html`);
writeFileSync(svgPath, svg, 'utf8');
writeFileSync(htmlPath, html, 'utf8');

console.log(
  JSON.stringify(
    {
      ok: true,
      title: `${data.name} ${data.version}`,
      subtitle: data.subtitlePlain,
      theme: `${data.themeId} · ${data.themeLabel}`,
      files: { svg: svgPath, html: htmlPath },
    },
    null,
    2,
  ),
);
