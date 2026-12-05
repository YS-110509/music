/**
 * Rhythm Forge promo poster renderer.
 *
 * The poster is deliberately a single deterministic SVG: the host plugin has
 * no image libraries, and a browser can rasterise this SVG to PNG at
 * 1920×1080 when the generated HTML is opened.
 */

const W = 1920;
const H = 1080;

const BLUE = '#4d6bfe';
const INK = '#08122e';
const INK_SOFT = '#46536f';
const PAPER = '#f7f9ff';

const FONT_SANS = "'Segoe UI','Microsoft YaHei',system-ui,sans-serif";
const FONT_DISPLAY = "'Segoe UI Variable Display','Segoe UI',system-ui,sans-serif";
const FONT_CN = "'Microsoft YaHei','PingFang SC',sans-serif";

const THEME_EN = {
  abyss: 'DEEP SEA WHALE THEME',
  neon: 'NEON NIGHT THEME',
  starry: 'STARRY NIGHT THEME',
  sakura: 'SAKURA THEME',
  forest: 'FOREST THEME',
  sunset: 'SUNSET THEME',
};

function normalizeHex(value, fallback) {
  const raw = String(value ?? '').trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    return `#${raw.slice(1).split('').map((c) => c + c).join('')}`.toLowerCase();
  }
  return fallback;
}

function rgb(hex) {
  const value = normalizeHex(hex, '#000000').slice(1);
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
}

function toHex(channel) {
  return Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0');
}

export function rgba(hex, alpha) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')})`;
}

function mix(hex, target, amount) {
  const a = rgb(hex);
  const b = rgb(target);
  const t = Math.max(0, Math.min(1, amount));
  return `#${a.map((v, i) => toHex(v + (b[i] - v) * t)).join('')}`;
}

function lighten(hex, amount) {
  return mix(hex, '#ffffff', amount);
}

function darken(hex, amount) {
  return mix(hex, '#000000', amount);
}

const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

function icon(kind, x, y, color) {
  if (kind === 'keys') {
    return `<g transform="translate(${x},${y})" fill="${color}">
      <rect x="0" y="2" width="5" height="10" rx="1.4"/>
      <rect x="7" y="0" width="5" height="12" rx="1.4"/>
      <rect x="14" y="4" width="5" height="9" rx="1.4"/>
    </g>`;
  }
  if (kind === 'cube') {
    return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round">
      <path d="M9 1.5 16 5.4v7.8L9 17.1 2 13.2V5.4Z"/>
      <path d="M2 5.4 9 9.2l7-3.8M9 9.2v7.9"/>
    </g>`;
  }
  if (kind === 'qr') {
    return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.7">
      <rect x="1" y="1" width="6" height="6" rx="1.2"/><rect x="11" y="1" width="6" height="6" rx="1.2"/><rect x="1" y="11" width="6" height="6" rx="1.2"/>
      <path d="M11 11h2v2h-2zM15 11h2v2h-2zM11 15h2v2h-2zM15 15h2v2h-2z" fill="${color}" stroke="none"/>
    </g>`;
  }
  if (kind === 'search') {
    return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round">
      <circle cx="8" cy="8" r="5.6"/>
      <path d="M12.2 12.2 17 17"/>
    </g>`;
  }
  if (kind === 'star') {
    return `<g transform="translate(${x},${y})" fill="${color}">
      <path d="M9 .7 11.3 6.2 17.2 6.2 12.5 10.2 14.2 16.2 9 12.7 3.8 16.2 5.5 10.2 .8 6.2 6.7 6.2Z"/>
    </g>`;
  }
  if (kind === 'mirror') {
    return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M1 9h4M13 9h4M5 5 1 9l4 4M13 5l4 4-4 4"/>
      <rect x="7.2" y="5.8" width="3.6" height="6.4" rx="1.4" fill="${color}" stroke="none"/>
    </g>`;
  }
  if (kind === 'pwa') {
    return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <rect x="4" y="1.2" width="10" height="15.6" rx="2"/>
      <path d="M9 4.5v5M6.8 7.5 9 9.7l2.2-2.2"/>
      <circle cx="9" cy="13.6" r=".8" fill="${color}" stroke="none"/>
    </g>`;
  }
  if (kind === 'cover') {
    return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <rect x="1.5" y="2.5" width="15" height="13" rx="2"/>
      <circle cx="6" cy="7" r="1.6" fill="${color}" stroke="none"/>
      <path d="M2.5 13.5 7 9.5l3 2.6 2.4-2 3.2 3.4"/>
    </g>`;
  }
  if (kind === 'boot') {
    return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round">
      <path d="M9 1.5a7.5 7.5 0 1 1-7.2 5.4"/>
      <path d="M9 1.5V5"/>
      <circle cx="9" cy="9" r="1.2" fill="${color}" stroke="none"/>
    </g>`;
  }
  if (kind === 'library') {
    return `<g transform="translate(${x},${y})" fill="${color}">
      <rect x="2" y="3" width="3.6" height="12" rx="1"/>
      <rect x="7.2" y="1.5" width="3.6" height="13.5" rx="1"/>
      <rect x="12.4" y="5" width="3.6" height="10" rx="1"/>
    </g>`;
  }
  return `<g transform="translate(${x},${y})" fill="${color}">
    <rect x="0" y="2" width="4" height="14" rx="1.2"/>
    <rect x="6" y="5" width="4" height="11" rx="1.2"/>
    <rect x="12" y="0" width="4" height="16" rx="1.2"/>
  </g>`;
}

function titleUnits(text) {
  return [...String(text)].reduce((total, char) => {
    if (/[A-Za-z0-9]/.test(char)) return total + 0.58;
    if (char === ' ' || char === '.') return total + 0.31;
    return total + 1;
  }, 0);
}

function spiralPath(cx, cy, r0, r1, turns, start, squashX = 1, squashY = 1) {
  const points = [];
  const steps = 132;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = start + t * turns * Math.PI * 2;
    const radius = r0 + (r1 - r0) * t;
    points.push(
      `${(cx + Math.cos(angle) * radius * squashX).toFixed(1)} ${(cy + Math.sin(angle) * radius * squashY).toFixed(1)}`,
    );
  }
  return `M ${points.join(' L ')}`;
}

export function renderPoster(input) {
  const data = input ?? {};
  const theme = data.theme ?? {};
  const accent = normalizeHex(theme.accent, '#5ff2e4');
  const accent2 = normalizeHex(theme.accent2, '#ff9ec4');
  const good = normalizeHex(theme.good, '#ffd98a');
  const themeText = normalizeHex(theme.text, '#e7fbff');
  const panel2 = normalizeHex(theme.panel2, '#0a2a3a');
  const bg = normalizeHex(theme.bg, '#041018');
  const panel = normalizeHex(theme.panel, '#071f2c');

  const accentBright = lighten(accent, 0.32);
  const accentDeep = darken(accent, 0.76);
  const themeLabel = String(data.themeLabel || '深海鲸歌');
  const themeEnglish = String(
    data.themeEnglish || THEME_EN[data.themeId] || `${String(data.themeId || 'rhythm').toUpperCase()} THEME`,
  );
  const themeChars = [...themeLabel].slice(0, 4);

  const version = String(data.version || 'v1.0.0');
  const date = String(data.date || '');
  const tagline = String(data.tagline || '自动谱面音游');
  const team = String(data.team || 'Siroukin Team');
  const name = String(data.name || 'Rhythm Forge');
  const words = name.trim().split(/\s+/).filter(Boolean);
  const titleLines = words.length > 1 ? [words[0], words.slice(1).join(' ')] : [name];
  const titleSize = Math.max(74, Math.min(156, Math.floor(760 / Math.max(1, ...titleLines.map(titleUnits)))));
  const titleBaselines = titleLines.length > 1 ? [400, 548] : [480];

  const subtitleLines = Array.isArray(data.subtitleLines) && data.subtitleLines.length
    ? data.subtitleLines
    : [[{ t: '导入任意音频，' }, { t: '一键成谱', strong: true }, { t: '。' }]];
  const chipsY = subtitleLines.length > 1 ? 714 : 676;
  const keyLabelY = chipsY + 76;
  const keyY = chipsY + 104;

  const keys = Array.isArray(data.keys) && data.keys.length >= 4 ? data.keys.slice(0, 6) : ['S', 'D', 'F', 'J', 'K', 'L'];
  const laneCount = keys.length >= 6 ? 6 : 4;
  const has3d = Boolean(data.has3d ?? true);

  const card = { x: 916, y: 112, w: 936, h: 828, r: 42 };
  const inner = { l: card.x + 26, r: card.x + card.w - 26, t: card.y + 24, b: card.y + card.h - 30 };
  const vp = { x: card.x + card.w * 0.57, y: card.y + card.h * 0.335 };

  const project = (t, xBottom) => [
    vp.x + (xBottom - vp.x) * t,
    vp.y + (inner.b - vp.y) * t,
  ];

  const laneW = (inner.r - inner.l) / laneCount;
  const lanes = Array.from({ length: laneCount }, (_, index) => {
    const x0 = inner.l + index * laneW;
    return { index, x0, x1: x0 + laneW, cx: x0 + laneW / 2 };
  });

  const lanesSvg = lanes
    .map((lane) => {
      const [x0b, yb] = project(1, lane.x0);
      const [x1b] = project(1, lane.x1);
      const [x0t, yt] = project(0.02, lane.x0);
      const [x1t] = project(0.02, lane.x1);
      const fill = lane.index % 2 === 0 ? rgba(accent, 0.055) : rgba(accent, 0.018);
      return `<polygon points="${x0t},${yt} ${x1t},${yt} ${x1b},${yb} ${x0b},${yb}" fill="${fill}"/>`;
    })
    .join('\n');

  const edgesSvg = [...lanes.map((lane) => lane.x0), lanes[laneCount - 1].x1]
    .map((x) => {
      const [xt, yt] = project(0.02, x);
      const [xb, yb] = project(1, x);
      return `<line x1="${xt}" y1="${yt}" x2="${xb}" y2="${yb}" stroke="${rgba(accent, 0.32)}" stroke-width="1.6"/>`;
    })
    .join('\n');

  const beatsSvg = Array.from({ length: 11 }, (_, index) => {
    const t = 0.12 + index * 0.079;
    const [xl, y] = project(t, inner.l);
    const [xr] = project(t, inner.r);
    return `<line x1="${xl.toFixed(1)}" y1="${y.toFixed(1)}" x2="${xr.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${rgba(accent, 0.03 + t * 0.1)}" stroke-width="${(0.8 + t * 1.4).toFixed(1)}"/>`;
  }).join('\n');

  function note(laneIndex, t, color, kind = 'tap') {
    const lane = lanes[laneIndex];
    if (!lane) return '';
    const [cx, cy] = project(t, lane.cx);
    const w = laneW * 0.56 * t + 7;
    const h = 12 + 18 * t;
    if (kind === 'hold') {
      const t2 = Math.min(0.98, t + 0.2);
      const [cx2, cy2] = project(t2, lane.cx);
      const tailW = w * 0.46;
      return `<g filter="url(#glowSoft)">
        <path d="M ${cx.toFixed(1)} ${(cy + h * 0.35).toFixed(1)} L ${cx2.toFixed(1)} ${cy2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${tailW.toFixed(1)}" stroke-linecap="round" opacity=".24"/>
        <rect x="${(cx2 - w / 2).toFixed(1)}" y="${(cy2 - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(h / 2).toFixed(1)}" fill="${color}"/>
        <rect x="${(cx2 - w * 0.26).toFixed(1)}" y="${(cy2 - h * 0.12).toFixed(1)}" width="${(w * 0.52).toFixed(1)}" height="${(h * 0.24).toFixed(1)}" rx="${(h * 0.12).toFixed(1)}" fill="#fff6dc" opacity=".7"/>
      </g>`;
    }
    return `<g filter="url(#glowSoft)">
      <rect x="${(cx - w / 2).toFixed(1)}" y="${(cy - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(h / 2).toFixed(1)}" fill="${color}"/>
      <rect x="${(cx - w * 0.28).toFixed(1)}" y="${(cy - h * 0.13).toFixed(1)}" width="${(w * 0.56).toFixed(1)}" height="${(h * 0.26).toFixed(1)}" rx="${(h * 0.13).toFixed(1)}" fill="#eafeff" opacity=".72"/>
    </g>`;
  }

  const notes = [
    [0, 0.42, accentBright],
    [2, 0.56, accentBright],
    [4, 0.63, good, 'hold'],
    [1, 0.72, accentBright],
    [3, 0.76, accent2],
    [5, 0.82, accentBright],
    [2, 0.88, accentBright],
    [0, 0.94, accentBright],
    [4, 0.9, accentBright],
    [3, 0.97, accent2],
  ]
    .filter(([lane]) => lane < laneCount)
    .map(([lane, t, color, kind]) => note(lane, t, color, kind))
    .join('\n');

  const featureList = Array.isArray(data.features) && data.features.length
    ? data.features
    : [{ label: '自动谱面', kind: 'roll' }];
  const featureWidths = featureList.map((feature) => 30 + 18 + String(feature.label).length * 18.5 + 28);
  let featureCount = featureList.length;
  while (featureCount > 2 && featureWidths.slice(0, featureCount).reduce((a, b) => a + b, 0) + (featureCount - 1) * 10 > 780) {
    featureCount -= 1;
  }
  const featuresSvg = featureList.slice(0, featureCount).map((feature, index) => {
    const width = featureWidths[index];
    const x = 112 + featureWidths.slice(0, index).reduce((a, b) => a + b + 10, 0);
    return `<g transform="translate(${x},${chipsY})">
      <rect width="${width}" height="48" rx="24" fill="#ffffff" stroke="#e2e8f6"/>
      ${icon(feature.kind, 18, 14, BLUE)}
      <text x="40" y="30" font-family="${FONT_CN}" font-size="17" font-weight="600" fill="${INK}">${esc(feature.label)}</text>
    </g>`;
  }).join('\n');

  let keyX = 112;
  const keycaps = keys.map((key, index) => {
    if (keys.length >= 6 && index === 3) keyX += 30;
    const hot = key === 'F' || key === 'J';
    const g = `<g>
      <rect x="${keyX}" y="${keyY + 4}" width="66" height="66" rx="16" fill="rgba(8,18,46,.09)"/>
      <rect x="${keyX}" y="${keyY}" width="66" height="66" rx="16" fill="${hot ? 'url(#keyHot)' : '#ffffff'}" stroke="${hot ? rgba(accent, 0.55) : '#dfe6f5'}" stroke-width="1.2"/>
      <text x="${keyX + 33}" y="${keyY + 43}" text-anchor="middle" font-family="${FONT_SANS}" font-size="27" font-weight="700" fill="${hot ? '#04302f' : '#22304d'}">${esc(key)}</text>
    </g>`;
    keyX += 78;
    return g;
  }).join('\n');

  const subtitleSvg = subtitleLines.map((line, index) => {
    const y = 626 + index * 48;
    return `<text x="112" y="${y}">${line.map((segment) => `<tspan${segment.strong ? ` font-weight="700" fill="${INK}"` : ''}>${esc(segment.t)}</tspan>`).join('')}</text>`;
  }).join('\n    ');

  const titleSvg = titleLines.map((line, index) => {
    const isLast = index === titleLines.length - 1;
    const baseline = titleBaselines[index] ?? 400 + index * 148;
    const fill = isLast ? 'fill="url(#title)"' : `fill="${INK}"`;
    return `<text x="108" y="${baseline}" font-size="${titleSize}" ${fill}>${esc(line)}${isLast ? `<tspan fill="${accent}">.</tspan>` : ''}</text>`;
  }).join('\n    ');

  const isStarry = Boolean(data.hasStarry ?? data.themeId === 'starry');
  const themeCharsSvg = themeChars.map((char, index) => `<text x="${card.x + card.w - 56}" y="${card.y + 186 + index * 68}">${esc(char)}</text>`).join('\n          ');
  const modeChip = isStarry ? `${keys.length}K · MIRROR` : `${keys.length}K · ${has3d ? '3D' : '2D'}`;
  const tags = isStarry
    ? `${keys.length >= 6 ? '4K / 6K' : '4K'} · ${has3d ? '2D / 3D' : '2D'} · MIRROR`
    : `${keys.length >= 6 ? '4K / 6K' : '4K'} · ${has3d ? '2D / 3D' : '2D'}`;
  const footerRight = String(data.footerRight || `${name} ${version} · ${tags}`);
  const footerLeft = String(data.footerLeft || '导入任意音频 · 自动生成可游玩谱面');

  const hero = `
<g>
  <rect x="${card.x}" y="${card.y}" width="${card.w}" height="${card.h}" rx="${card.r}" fill="url(#cardBg)" stroke="url(#cardStroke)" stroke-width="1.5"/>
  <g clip-path="url(#cardClip)">
    <ellipse cx="${card.x + card.w * 0.68}" cy="${card.y + 120}" rx="${card.w * 0.5}" ry="300" fill="url(#haloMint)" opacity=".55"/>
    <ellipse cx="${card.x + card.w * 0.18}" cy="${card.y + card.h * 0.86}" rx="360" ry="260" fill="url(#haloBlue)" opacity=".5"/>
    <g opacity=".9">
      <polygon points="${vp.x},${vp.y} ${inner.l},${inner.b} ${inner.r},${inner.b}" fill="url(#roadFill)"/>
      ${lanesSvg}
      ${beatsSvg}
      ${edgesSvg}
      <line x1="${inner.l}" y1="${inner.b}" x2="${inner.r}" y2="${inner.b}" stroke="url(#judgeLine)" stroke-width="5" filter="url(#glowStrong)"/>
      <line x1="${inner.l}" y1="${inner.b}" x2="${inner.r}" y2="${inner.b}" stroke="${lighten(themeText, 0.1)}" stroke-width="1.6"/>
    </g>
    ${notes}
    <g fill="${lighten(themeText, 0.1)}" opacity=".5">
      <circle cx="${card.x + 110}" cy="${card.y + 220}" r="1.8"/>
      <circle cx="${card.x + 180}" cy="${card.y + 340}" r="1.2"/>
      <circle cx="${card.x + 820}" cy="${card.y + 240}" r="1.5"/>
      <circle cx="${card.x + 760}" cy="${card.y + 420}" r="1.1"/>
      <circle cx="${card.x + 60}" cy="${card.y + 520}" r="1.3"/>
    </g>
    <g font-family="${FONT_SANS}">
      <g transform="translate(${card.x + 34},${card.y + 34})">
        <rect x="0" y="0" width="112" height="34" rx="17" fill="${rgba(bg, 0.55)}" stroke="${rgba(accent, 0.3)}"/>
        <circle cx="18" cy="17" r="3.2" fill="${accentBright}"/>
        <text x="30" y="22" font-size="12.5" font-weight="700" letter-spacing="1.6" fill="${lighten(themeText, 0.18)}">${esc(modeChip)}</text>
      </g>
      <g text-anchor="end" font-family="${FONT_CN}">
        <text x="${card.x + card.w - 40}" y="${card.y + 86}" font-size="11.5" font-weight="600" letter-spacing="3.2" fill="${rgba(lighten(themeText, 0.18), 0.32)}">${esc(themeEnglish)}</text>
        <line x1="${card.x + card.w - 254}" y1="${card.y + 100}" x2="${card.x + card.w - 40}" y2="${card.y + 100}" stroke="${rgba(accent, 0.22)}"/>
        <g font-size="54" font-weight="600" fill="${rgba(accent, 0.09)}" letter-spacing="0">
          ${themeCharsSvg}
        </g>
        <circle cx="${card.x + card.w - 98}" cy="${card.y + 430}" r="3" fill="${rgba(accent, 0.35)}"/>
      </g>
      <text x="${card.x + 36}" y="${card.y + 448}" font-size="17" font-weight="600" letter-spacing="3.4" fill="${rgba(lighten(themeText, 0.18), 0.55)}">RHYTHM HIGHWAY</text>
      <g transform="translate(${card.x + 32},${card.y + 474})" filter="url(#glowText)">
        <text x="0" y="52" font-family="${FONT_DISPLAY}" font-size="58" font-weight="800" letter-spacing="-1" fill="#f2fffe">PERFECT<tspan fill="${good}">+</tspan></text>
      </g>
      <text x="${card.x + 36}" y="${card.y + 556}" font-size="14" font-weight="700" letter-spacing="3" fill="${rgba(themeText, 0.5)}">COMBO 128　·　SCORE 1,024,000</text>
    </g>
  </g>
</g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_SANS}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/>
    <stop offset=".48" stop-color="${PAPER}"/>
    <stop offset="1" stop-color="#eef3ff"/>
  </linearGradient>
  <radialGradient id="bgGlow" cx=".83" cy=".12" r=".72">
    <stop offset="0" stop-color="#dfe8ff" stop-opacity=".95"/>
    <stop offset="1" stop-color="#dfe8ff" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="bgGlow2" cx=".1" cy=".95" r=".55">
    <stop offset="0" stop-color="${lighten(accent, 0.82)}" stop-opacity=".8"/>
    <stop offset="1" stop-color="${lighten(accent, 0.82)}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="title" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#14327c"/>
    <stop offset=".55" stop-color="${BLUE}"/>
    <stop offset="1" stop-color="${darken(accent, 0.35)}"/>
  </linearGradient>
  <linearGradient id="ribbon" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0" stop-color="${BLUE}" stop-opacity="0"/>
    <stop offset=".35" stop-color="${BLUE}" stop-opacity=".45"/>
    <stop offset=".7" stop-color="${accentBright}" stop-opacity=".55"/>
    <stop offset="1" stop-color="${accentBright}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="cardBg" x1="0" y1="0" x2=".7" y2="1">
    <stop offset="0" stop-color="${panel2}"/>
    <stop offset=".55" stop-color="${bg}"/>
    <stop offset="1" stop-color="${darken(bg, 0.35)}"/>
  </linearGradient>
  <linearGradient id="cardStroke" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${rgba(accent, 0.65)}"/>
    <stop offset=".45" stop-color="${rgba(accent, 0.12)}"/>
    <stop offset="1" stop-color="${rgba(BLUE, 0.45)}"/>
  </linearGradient>
  <radialGradient id="haloMint" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="${accentDeep}" stop-opacity=".9"/>
    <stop offset="1" stop-color="${accentDeep}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="haloBlue" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#1f3f96" stop-opacity=".8"/>
    <stop offset="1" stop-color="#1f3f96" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="roadFill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${accentDeep}" stop-opacity=".25"/>
    <stop offset=".5" stop-color="${accentDeep}" stop-opacity=".55"/>
    <stop offset="1" stop-color="${lighten(accentDeep, 0.12)}" stop-opacity=".8"/>
  </linearGradient>
  <linearGradient id="judgeLine" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${accentBright}" stop-opacity="0"/>
    <stop offset=".2" stop-color="${accentBright}" stop-opacity=".85"/>
    <stop offset=".5" stop-color="#ffffff"/>
    <stop offset=".8" stop-color="${accentBright}" stop-opacity=".85"/>
    <stop offset="1" stop-color="${accentBright}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="keyHot" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${lighten(accent, 0.42)}"/>
    <stop offset="1" stop-color="${accent}"/>
  </linearGradient>
  <filter id="glowSoft" x="-80%" y="-80%" width="260%" height="260%">
    <feGaussianBlur stdDeviation="7" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="glowStrong" x="-30%" y="-300%" width="160%" height="700%">
    <feGaussianBlur stdDeviation="9" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="glowText" x="-40%" y="-80%" width="180%" height="260%">
    <feGaussianBlur stdDeviation="10" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="cardShadow" x="-30%" y="-20%" width="170%" height="150%">
    <feDropShadow dx="0" dy="34" stdDeviation="38" flood-color="#1a3575" flood-opacity=".22"/>
  </filter>
  <filter id="blurRibbon" x="-30%" y="-50%" width="160%" height="200%">
    <feGaussianBlur stdDeviation="26"/>
  </filter>
  <clipPath id="cardClip">
    <rect x="${card.x}" y="${card.y}" width="${card.w}" height="${card.h}" rx="${card.r}"/>
  </clipPath>
  <pattern id="dots" width="34" height="34" patternUnits="userSpaceOnUse">
    <circle cx="1.5" cy="1.5" r="1.3" fill="${BLUE}" opacity=".10"/>
  </pattern>
</defs>

<rect width="${W}" height="${H}" fill="url(#bg)"/>
<rect width="${W}" height="${H}" fill="url(#bgGlow)"/>
<rect width="${W}" height="${H}" fill="url(#bgGlow2)"/>
<rect x="760" y="0" width="1160" height="${H}" fill="url(#dots)" opacity=".55"/>

<g filter="url(#blurRibbon)" opacity=".85">
  <path d="M700 1010 C980 850 1110 690 1320 530 C1510 386 1700 330 1950 250" fill="none" stroke="url(#ribbon)" stroke-width="120" stroke-linecap="round"/>
</g>
<g fill="none" stroke="${BLUE}" opacity=".10">
  <circle cx="1830" cy="60" r="210" stroke-width="1.4"/>
  <circle cx="1830" cy="60" r="292" stroke-width="1.1"/>
  <circle cx="1830" cy="60" r="374" stroke-width=".9"/>
</g>

<g>
  <g transform="translate(112,84)">
    <rect width="44" height="44" rx="13" fill="${INK}"/>
    <rect x="12" y="21" width="5" height="12" rx="2.5" fill="${accentBright}"/>
    <rect x="20" y="14" width="5" height="19" rx="2.5" fill="#ffffff"/>
    <rect x="28" y="18" width="5" height="15" rx="2.5" fill="${BLUE}"/>
  </g>
  <text x="172" y="114" font-size="17" font-weight="800" letter-spacing="2.2" fill="${INK}">${esc(name.toUpperCase())}</text>
  <text x="172" y="134" font-size="12.5" font-weight="500" letter-spacing="1.1" fill="${INK_SOFT}">${esc(tagline)} · AUTO-CHART RHYTHM GAME</text>
  <g transform="translate(1424,62)">
    <rect width="124" height="36" rx="18" fill="#ffffff" stroke="#dbe3f6"/>
    <circle cx="19" cy="18" r="4" fill="${accent}"/>
    <text x="31" y="23" font-size="14" font-weight="700" letter-spacing=".6" fill="${INK}">${esc(version)}</text>
  </g>
  <text x="1580" y="86" font-size="13.5" font-weight="500" fill="${INK_SOFT}">${esc(date)} · ${esc(themeLabel)}</text>
</g>

<g>
  <text x="112" y="248" font-size="14" font-weight="700" letter-spacing="3.4" fill="${BLUE}">NEW RELEASE · ${esc(version)}</text>
  <g font-family="${FONT_DISPLAY}" font-weight="800" letter-spacing="-5">
    ${titleSvg}
  </g>
  <g font-family="${FONT_CN}" font-size="30" fill="${INK_SOFT}">
    ${subtitleSvg}
  </g>
  <g font-family="${FONT_CN}">
    ${featuresSvg}
  </g>
</g>

<g>
  <text x="112" y="${keyLabelY}" font-size="12.5" font-weight="700" letter-spacing="2.8" fill="#7c89a6">${keys.length}-KEY MODE</text>
  <text x="${keys.length >= 6 ? 256 : 226}" y="${keyLabelY}" font-size="12.5" font-weight="600" letter-spacing=".4" fill="#9aa5bd">${keys.length >= 6 ? '支持 4K / 6K 随时切换' : '支持触屏 / 鼠标'}</text>
  ${keycaps}
</g>

<line x1="112" y1="976" x2="1848" y2="976" stroke="#dde4f2"/>
<text x="112" y="1012" font-size="14" font-weight="600" fill="${INK_SOFT}">${esc(footerLeft)}</text>
<text x="1848" y="1012" text-anchor="end" font-size="13" font-weight="500" fill="#8b96ae">${esc(footerRight)} · by ${esc(team)}</text>

<g filter="url(#cardShadow)">${hero}</g>
</svg>`;
}

export function renderHtml(svg, data = {}) {
  const title = `${data.name || 'Rhythm Forge'} ${data.version || ''} Poster`.trim();
  const filename = String(data.slug || 'rhythm-forge-poster').replace(/[^a-z0-9-]/gi, '-');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  html,body{margin:0;min-height:100%;background:#171b25;font-family:"Segoe UI","Microsoft YaHei",system-ui,sans-serif}
  body{display:grid;place-items:center;padding:32px 24px 88px}
  .stage{width:1920px;height:1080px;max-width:calc(100vw - 48px);aspect-ratio:16/9;box-shadow:0 30px 90px rgba(0,0,0,.5);position:relative}
  .stage svg{width:100%;height:100%;display:block}
  .bar{position:fixed;left:0;right:0;bottom:0;height:64px;display:flex;align-items:center;justify-content:center;gap:14px;background:rgba(12,15,22,.92);backdrop-filter:blur(10px);border-top:1px solid rgba(255,255,255,.08)}
  .hint{color:#9aa6bd;font-size:13px;letter-spacing:.3px}
  button{border:0;border-radius:999px;padding:10px 20px;background:#4d6bfe;color:#fff;font:600 13px/1 "Segoe UI","Microsoft YaHei",sans-serif;cursor:pointer}
  button:hover{background:#3d5af0}
  @media (max-width:900px){.hint{display:none}}
</style>
</head>
<body>
<div class="stage">${svg}</div>
<div class="bar">
  <span class="hint">1920 × 1080 · 海报为矢量 SVG，下面按钮导出 PNG</span>
  <button id="download">下载 PNG</button>
</div>
<script>
(() => {
  const svg = document.querySelector('.stage svg');
  const button = document.getElementById('download');
  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = '正在导出…';
    try {
      await document.fonts.ready;
      const xml = new XMLSerializer().serializeToString(svg);
      const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 1920;
      canvas.height = 1080;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, 1920, 1080);
      URL.revokeObjectURL(url);
      const link = document.createElement('a');
      link.download = ${JSON.stringify(`${filename}-1920x1080.png`)};
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      button.disabled = false;
      button.textContent = '下载 PNG';
    }
  });
})();
</script>
</body>
</html>`;
}
