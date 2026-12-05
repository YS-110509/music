import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const THEME_EN = {
  abyss: 'DEEP SEA WHALE THEME',
  neon: 'NEON NIGHT THEME',
  starry: 'STARRY NIGHT THEME',
  sakura: 'SAKURA THEME',
  forest: 'FOREST THEME',
  sunset: 'SUNSET THEME',
};

const CSS_KEYS = ['bg', 'panel', 'panel2', 'line', 'accent', 'accent2', 'good', 'miss', 'text', 'dim'];

function cleanBullet(line) {
  return line
    .replace(/^-\s*/, '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseThemeVars(html, themeId) {
  let block = '';
  if (themeId) {
    const escaped = themeId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    block = html.match(new RegExp(`:root\\[data-theme=["']${escaped}["']\\]\\{([\\s\\S]*?)\\}`))?.[1] ?? '';
  }
  if (!block) block = html.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
  const colors = {};
  for (const match of block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    const key = match[1].trim();
    if (CSS_KEYS.includes(key)) colors[key] = match[2].trim();
  }
  return colors;
}

function formatDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
}

function splitSubtitle(text) {
  const raw = String(text ?? '').replace(/\r/g, '').trim();
  if (!raw) return null;
  let parts = raw.split('\n').map((part) => part.trim()).filter(Boolean);
  if (parts.length === 1) {
    const at = raw.search(/[，,]/);
    if (at > 0 && at < raw.length - 1) parts = [raw.slice(0, at + 1), raw.slice(at + 1).trim()];
  }
  return parts.slice(0, 2).map((part) => [{ t: part }]);
}

export function slugify(name, version) {
  const base = String(name || 'rhythm-forge')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'rhythm-forge';
  const suffix = String(version || '').replace(/[^a-z0-9.]+/gi, '');
  return `${base}${suffix ? `-${suffix}` : ''}-poster`;
}

/**
 * Read the live app (single-file index.html + README) and derive everything the
 * poster needs. The app stays the source of truth: version, theme, tagline,
 * keys, changelog highlights and team credit are all taken from the files.
 */
export function extractAppInfo(appDir, options = {}) {
  const indexPath = join(appDir, 'index.html');
  if (!existsSync(indexPath)) {
    throw new Error(`No index.html found in ${appDir}. Pass appDir pointing at the Rhythm Forge folder.`);
  }
  const readmePath = join(appDir, 'README.md');
  const html = readFileSync(indexPath, 'utf8');
  const readme = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : '';

  const htmlTitle = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() ?? '';
  const readmeTitle = readme.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? '';
  const sourceTitle = readmeTitle || htmlTitle || 'Rhythm Forge · 自动谱面音游';
  const [rawName, ...taglineParts] = sourceTitle.split('·');
  const name = rawName
    .replace(/^#\s*/, '')
    .replace(/\s+v?\d+(?:\.\d+){1,3}\s*$/i, '')
    .trim() || 'Rhythm Forge';
  const tagline = taglineParts.join('·').trim() || '自动谱面音游';

  const version = (
    html.match(/RF_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1] ||
    htmlTitle.match(/\bv\d+(?:\.\d+){1,3}\b/)?.[0] ||
    readme.match(/当前版本[：:]\s*(v?\d+(?:\.\d+){1,3})/)?.[1] ||
    'v1.0.0'
  ).replace(/^v?/i, 'v');
  const versionDigits = version.replace(/^v/i, '');

  const changelogLines = readme.split(/\r?\n/);
  const changelogStart = changelogLines.findIndex(
    (line) => /^###\s/.test(line) && line.includes(versionDigits),
  );
  let highlights = [];
  let changelog = '';
  if (changelogStart >= 0) {
    let end = changelogLines.length;
    for (let index = changelogStart + 1; index < changelogLines.length; index += 1) {
      if (/^#{1,3}\s/.test(changelogLines[index])) {
        end = index;
        break;
      }
    }
    changelog = changelogLines.slice(changelogStart, end).join('\n');
    highlights = changelogLines
      .slice(changelogStart + 1, end)
      .filter((line) => /^-\s+/.test(line))
      .map(cleanBullet);
  }
  if (!changelog) {
    changelog = highlights.join('\n') || readme.slice(0, 4000);
  }

  const changelogDate = changelogLines[changelogStart]?.match(/(\d{4}-\d{2}-\d{2})/)?.[1];
  let date = changelogDate ? formatDate(changelogDate) : '';
  if (!date) {
    try {
      date = formatDate(statSync(indexPath).mtime);
    } catch {
      date = '';
    }
  }

  const themeId = String(options.theme ?? '').trim() || html.match(/<html[^>]*\bdata-theme=["']([^"']+)["']/i)?.[1]?.trim() || 'abyss';
  const themeButton = html.match(new RegExp(`data-theme-btn=["']${themeId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>([^<]+)<`))?.[1] ?? '';
  const themeLabel = themeButton.replace(/^[^\p{L}\p{N}]+/u, '').trim() || themeId;
  const colors = parseThemeVars(html, themeId);

  const team = html.match(/Develop(?:ed)?\s+by\s+([^<\n]+)/i)?.[1]?.trim() || 'Siroukin Team';

  const keyLine = readme.split(/\r?\n/).find((line) => /6\s*键[：:]/.test(line)) ?? '';
  const parsedKeys = [...keyLine.matchAll(/\b([SDFJKL])\b/g)].map((match) => match[1]);
  const keys = parsedKeys.length >= 4 ? [...new Set(parsedKeys)].slice(0, 6) : ['S', 'D', 'F', 'J', 'K', 'L'];

  const has6 = /6\s*键/.test(changelog);
  const has3d = /3D/i.test(changelog);
  const hasEditor = /谱面编辑器|钢琴卷/.test(changelog);
  const hasShare = /二维码|扫码|分享/.test(changelog);
  const hasStream = /流媒体/.test(changelog);
  const hasStarry = /星空|星月夜/.test(changelog);
  const hasMirror = /横屏对称|Mirror/i.test(changelog);
  const hasPwa = /PWA|离线启动|主屏幕|添加到主屏幕/.test(changelog);
  const hasBoot = /启动加载页|启动页/.test(changelog);
  const hasCover = /封面/.test(changelog);
  const hasLibrary = /我的库/.test(changelog);

  const features = [];
  if (hasStarry) features.push({ label: '星空主题', kind: 'star' });
  if (hasMirror) features.push({ label: '横屏对称', kind: 'mirror' });
  if (hasPwa) features.push({ label: 'PWA 离线', kind: 'pwa' });
  if (hasCover && features.length < 4) features.push({ label: '曲库封面', kind: 'cover' });
  if (hasBoot && features.length < 4) features.push({ label: '启动加载页', kind: 'boot' });
  if (hasLibrary && features.length < 4) features.push({ label: '我的库', kind: 'library' });
  if (has6 && features.length < 4) features.push({ label: '6 键模式', kind: 'keys' });
  if (has3d && features.length < 4) features.push({ label: '3D 透视', kind: 'cube' });
  if (hasEditor && features.length < 4) features.push({ label: '钢琴卷编辑器', kind: 'roll' });
  if (hasShare && features.length < 4) features.push({ label: '扫码分享', kind: 'qr' });
  if (hasStream && features.length < 4) features.push({ label: '流媒体搜歌', kind: 'search' });
  if (!features.length) features.push({ label: '自动谱面', kind: 'roll' });

  let line1 = [];
  let line2;
  if (hasStarry && hasMirror) {
    line1 = [
      { t: '全新 ' },
      { t: '星空主题', strong: true },
      { t: '与 ' },
      { t: '横屏对称', strong: true },
      { t: '，' },
    ];
    line2 = hasPwa
      ? [{ t: 'PWA 离线启动，' }, { t: '把节奏装进口袋', strong: true }, { t: '。' }]
      : [{ t: '让每一次开谱都像走进星夜', strong: true }, { t: '。' }];
  } else if (hasStarry) {
    line1 = [{ t: '全新 ' }, { t: '星空主题', strong: true }, { t: '上线，' }];
    line2 = [{ t: '把星夜、月晕与漩涡' }, { t: '搬进谱面', strong: true }, { t: '。' }];
  } else if (hasMirror) {
    line1 = [{ t: '全新 ' }, { t: '横屏对称', strong: true }, { t: '玩法，' }];
    line2 = [{ t: '不画判定线，' }, { t: '双块重合即判定', strong: true }, { t: '。' }];
  } else if (hasLibrary) {
    line1 = [
      { t: '全新 ' },
      { t: '我的库', strong: true },
      { t: '与 ' },
      { t: '流媒体搜索', strong: true },
      { t: '，' },
    ];
    line2 = [{ t: '让每一首歌都变成' }, { t: '可玩的谱面', strong: true }, { t: '。' }];
  } else if (has6 && has3d) {
    line1 = [
      { t: '全新 ' },
      { t: '6 键模式', strong: true },
      { t: '与 ' },
      { t: '3D 透视', strong: true },
      { t: '，' },
    ];
    line2 = hasEditor
      ? [{ t: '钢琴卷编辑器让任意音频' }, { t: '一键成谱', strong: true }, { t: '。' }]
      : [{ t: '导入任意音频，' }, { t: '一键成谱', strong: true }, { t: '。' }];
  } else if (has6) {
    line1 = [{ t: '全新 ' }, { t: '6 键模式', strong: true }, { t: ' 上线，' }];
  } else if (has3d) {
    line1 = [{ t: '全新 ' }, { t: '3D 透视视角', strong: true }, { t: '，' }];
  }

  if (!line2) {
    if (hasEditor) {
      line2 = [{ t: '钢琴卷编辑器让任意音频' }, { t: '一键成谱', strong: true }, { t: '。' }];
    } else if (hasShare) {
      line2 = [{ t: '谱面' }, { t: '扫码分享', strong: true }, { t: '，让好谱一键传开。' }];
    } else if (hasStream) {
      line2 = [
        { t: '流媒体搜歌 + 自动谱面，' },
        { t: '想打什么就打什么', strong: true },
        { t: '。' },
      ];
    } else {
      line2 = [{ t: '导入任意音频，' }, { t: '一键成谱', strong: true }, { t: '。' }];
    }
  }

  const subtitleLines = line1.length ? [line1, line2] : [line2];
  const subtitlePlain = subtitleLines.map((line) => line.map((part) => part.t).join('')).join('');
  const updateFoot = [hasStarry && '星空主题', hasMirror && '横屏对称', hasPwa && 'PWA 离线启动'].filter(Boolean);

  return {
    name,
    tagline,
    version,
    date,
    team,
    themeId,
    themeLabel,
    themeEnglish: THEME_EN[themeId] ?? `${themeId.toUpperCase()} THEME`,
    theme: {
      bg: colors.bg ?? '#041018',
      panel: colors.panel ?? '#071f2c',
      panel2: colors.panel2 ?? '#0a2a3a',
      line: colors.line ?? '#15485c',
      accent: colors.accent ?? '#5ff2e4',
      accent2: colors.accent2 ?? '#ff9ec4',
      good: colors.good ?? '#ffd98a',
      miss: colors.miss ?? '#ff6b81',
      text: colors.text ?? '#e7fbff',
      dim: colors.dim ?? '#7fa9b9',
    },
    subtitleLines,
    subtitlePlain,
    features,
    keys,
    has3d,
    hasStarry,
    hasMirror,
    hasPwa,
    highlights,
    footerLeft: updateFoot.length >= 2 ? updateFoot.join(' · ') : '导入任意音频 · 自动生成可游玩谱面',
    footerRight: '',
    slug: slugify(name, version),
    meta: {
      appDir,
      indexPath,
      readmePath: existsSync(readmePath) ? readmePath : null,
      themeId,
      themeRequested: options.theme ?? null,
      changelogFound: changelogStart >= 0,
    },
  };
}

export { splitSubtitle };
