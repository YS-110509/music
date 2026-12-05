import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { extractAppInfo, splitSubtitle } from './lib/app-info.js';
import { renderHtml, renderPoster } from './lib/render.js';

export const name = 'dsh-rf-poster';
export const inject = ['tools'];

const TOOL_NAME = 'rf_poster';

function sessionCwd(ctx, exec) {
  const session = exec.agent?.session;
  if (!session) return process.cwd();
  return ctx.get('workingDirectory')?.get(session) ?? session.header?.cwd ?? process.cwd();
}

function resolveAppDir(ctx, exec, requested) {
  const cwd = sessionCwd(ctx, exec);
  if (!requested) return resolve(cwd);
  return isAbsolute(requested) ? resolve(requested) : resolve(cwd, requested);
}

export function apply(ctx) {
  const tool = defineTool({
    name: TOOL_NAME,
    description:
      'Generate a 16:9 promotional poster for the Rhythm Forge (RF) rhythm game from the app currently in the workspace. ' +
      'Reads index.html and README.md to pick up the live version, active theme, tagline, key layout and latest changelog, ' +
      'then writes a 1920×1080 SVG poster plus an HTML preview with a one-click PNG export. ' +
      'Use this whenever the user asks for an RF poster, launch card, promo image or social announcement.',
    parameters: {
      appDir: {
        type: 'string',
        description:
          'Rhythm Forge app folder containing index.html and README.md. Defaults to the calling session working directory; relative paths resolve from it.',
      },
      outDir: {
        type: 'string',
        description:
          'Folder for the generated files. Defaults to <appDir>/posters; relative paths resolve from appDir.',
      },
      title: {
        type: 'string',
        description: 'Optional title override. Defaults to the game name from README/HTML.',
      },
      subtitle: {
        type: 'string',
        description:
          'Optional one-sentence subtitle override. Defaults to the latest-version highlights detected in the changelog.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean', required: true, description: 'Whether the poster was generated.' },
          title: { type: 'string', required: true, description: 'Poster title.' },
          version: { type: 'string', required: true, description: 'App version used on the poster.' },
          theme: { type: 'string', required: true, description: 'Active theme id and label.' },
          subtitle: { type: 'string', required: true, description: 'One-sentence subtitle on the poster.' },
          appDir: { type: 'string', required: true, description: 'Absolute app folder that was read.' },
          files: {
            type: 'object',
            required: true,
            additionalProperties: false,
            properties: {
              svg: { type: 'string', required: true, description: 'Absolute path of the 1920×1080 SVG.' },
              html: { type: 'string', required: true, description: 'Absolute path of the HTML preview/exporter.' },
            },
          },
          width: { type: 'number', required: true, description: 'Poster width in CSS pixels.' },
          height: { type: 'number', required: true, description: 'Poster height in CSS pixels.' },
          highlights: {
            type: 'array',
            required: true,
            description: 'Changelog bullets detected for the current version.',
            items: { type: 'string' },
          },
          hint: { type: 'string', description: 'How to export the PNG from the HTML file.' },
        },
      },
      render: (_args, value) => [
        {
          type: 'text',
          text: [
            `RF poster generated: ${value.title} · ${value.theme}.`,
            `SVG: ${value.files.svg}`,
            `HTML: ${value.files.html}`,
            `Subtitle: ${value.subtitle}`,
            'Open the HTML and click "下载 PNG" to export the 1920×1080 raster.',
          ].join('\n'),
        },
      ],
    },
    execute: async (args, exec) => {
      exec.signal.throwIfAborted();
      const appDir = resolveAppDir(ctx, exec, args.appDir);
      const data = extractAppInfo(appDir);

      if (args.title && args.title.trim()) data.name = args.title.trim();
      if (args.subtitle && args.subtitle.trim()) {
        const lines = splitSubtitle(args.subtitle);
        if (lines) {
          data.subtitleLines = lines;
          data.subtitlePlain = lines.map((line) => line.map((part) => part.t).join('')).join('');
        }
      }

      const outDir = args.outDir
        ? isAbsolute(args.outDir)
          ? resolve(args.outDir)
          : resolve(appDir, args.outDir)
        : join(appDir, 'posters');
      mkdirSync(outDir, { recursive: true });

      const svg = renderPoster(data);
      const html = renderHtml(svg, data);
      const svgPath = join(outDir, `${data.slug}.svg`);
      const htmlPath = join(outDir, `${data.slug}.html`);
      writeFileSync(svgPath, svg, 'utf8');
      writeFileSync(htmlPath, html, 'utf8');
      exec.signal.throwIfAborted();

      return {
        ok: true,
        title: `${data.name} ${data.version}`,
        version: data.version,
        theme: `${data.themeId} · ${data.themeLabel}`,
        subtitle: data.subtitlePlain,
        appDir,
        files: { svg: svgPath, html: htmlPath },
        width: 1920,
        height: 1080,
        highlights: data.highlights,
        hint: 'Open the HTML file in a browser and click 下载 PNG; the SVG is already 1920×1080.',
      };
    },
  });

  ctx.effect(() => ctx.tools.register(tool), 'rf-poster: register rf_poster tool');
}

export { TOOL_NAME };
