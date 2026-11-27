// 1. stats: hero row of numbers. Digits roll up like an odometer (CSS), then rest
// on the real value; the resting frame is the default, so a static reader sees it.
import { frame, esc, fmt, compact, footerText, int } from './common.mjs';

const KEYS = [
  ['coins_checked', 'coins checked'],
  ['launches_7d', 'launches, last 7 days'],
  ['agents', 'ERC-8004 agents read'],
  ['hooks', 'v4 hooks read'],
  ['mcp_tools', 'MCP tools'],
  ['erc_drafts', 'ERC drafts'],
  ['contracts', 'contracts read'],
];

export const name = 'stats';

export function render(data, t) {
  const tot = data.totals;
  if (!tot || typeof tot !== 'object') return null;
  const items = KEYS.filter(([k]) => Number.isFinite(+tot[k]) && tot[k] !== null && tot[k] !== '').slice(0, 6)
    .map(([k, label]) => ({ k, label, v: int(tot[k]) }));
  if (!items.length) return null;

  const W = 1200, H = 252, X0 = 32, X1 = W - 32;
  const tw = (X1 - X0) / items.length;
  const FS = items.length > 5 ? 40 : 44;
  const DW = FS * 0.58, CW = FS * 0.28, LH = FS * 1.15;
  const base = 168;
  const keyframes = new Map();
  let body = '', defs = '';

  items.forEach((it, i) => {
    const x = X0 + i * tw;
    const s = it.v >= 1e7 ? compact(it.v) : fmt(it.v);
    if (i > 0) body += `<line x1="${x}" y1="122" x2="${x}" y2="206" stroke="${t.grid}"/>`;
    const tx = x + (i > 0 ? 20 : 0);
    defs += `<clipPath id="c${i}"><rect x="${tx - 4}" y="${base - FS * 0.86}" width="${tw}" height="${FS * 1.14}"/></clipPath>`;
    let cx = tx, g = '';
    const digits = [...s].filter((c) => /\d/.test(c)).length;
    let di = 0;
    for (const ch of s) {
      if (/\d/.test(ch)) {
        const d = +ch, fromRight = digits - 1 - di;
        const cycles = fromRight < 3 ? 1 : 0; // low digits spin one extra turn
        const n = cycles * 10 + d;
        const off = Math.round(n * LH * 10) / 10;
        let strip = '';
        for (let k = 0; k <= n; k++) strip += `<text x="${(cx + DW / 2).toFixed(1)}" y="${(base + k * LH).toFixed(1)}" text-anchor="middle">${k % 10}</text>`;
        const kf = 'o' + String(off).replace('.', '_');
        keyframes.set(kf, off);
        const delay = (0.15 + i * 0.12 + di * 0.05).toFixed(2);
        g += `<g class="${kf}" style="animation-delay:${delay}s" transform="translate(0 -${off})">${strip}</g>`;
        cx += DW; di++;
      } else {
        const cw = ch === ',' || ch === '.' ? CW : FS * 0.8; // punctuation narrow, unit letter (K/M) wide
        g += `<text x="${(cx + cw / 2).toFixed(1)}" y="${base}" text-anchor="middle">${esc(ch)}</text>`;
        cx += cw;
      }
    }
    body += `<g clip-path="url(#c${i})" class="num">${g}</g>`;
    body += `<text class="m lab" x="${tx}" y="198">${esc(it.label)}</text>`;
  });

  let css = `.num text{font-size:${FS}px;font-weight:600;letter-spacing:-.01em}`;
  for (const [kf, off] of keyframes) {
    css += `.${kf}{transform:translateY(-${off}px);animation:${kf} 2.2s cubic-bezier(.16,.84,.24,1) both}@keyframes ${kf}{from{transform:translateY(0)}to{transform:translateY(-${off}px)}}`;
  }
  css += `.lab{animation:fade 1s ease-out .2s both}@keyframes fade{from{opacity:0}to{opacity:1}}`;

  const desc = items.map((it) => `${it.label}: ${fmt(it.v)}`).join('; ') + '.';
  return frame({
    w: W, h: H, theme: t,
    title: 'What Toll has read so far',
    subtitle: 'Running totals from Toll’s engine on Robinhood Chain; launches cover the last 7 days.',
    desc, body, css, defs, footer: footerText(data),
  });
}
