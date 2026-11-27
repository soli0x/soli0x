// Shared pieces: themes, text helpers, the card frame.
// Palettes were checked with the dataviz validate_palette.js script
// (see README-snippet.md for the numbers). Do not reorder slots without re-running it.

export const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif";
export const MONO = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";

export const THEMES = {
  dark: {
    name: 'dark',
    surface: '#0b0d0e',
    border: '#21262d',
    ink: '#e6edf3',
    ink2: '#8b949e',
    grid: '#1b2025',
    axis: '#30363d',
    accent: '#4ade80',
    accentInk: '#4ade80',
    glow: '#4ade80',
    // categorical, fixed order (adjacent + donut wrap: CVD dE >= 12.5)
    cat: ['#1fb954', '#338ced', '#e76624', '#00a888', '#9887ef'],
    // globe dots are a scatter (every pair can touch): only 3 hues pass all-pairs
    planet: ['#1fb954', '#338ced', '#6a4ce2'],
    other: '#5b636a', // "not read": neutral, not a series hue
    other2: '#9aa3ab', // states past the palette, folded into one light neutral
    status: { against: '#c4284a', careful: '#f29520', clear: '#4ade80' },
    sphere: ['#141a1f', '#0b0d0e'],
  },
  light: {
    name: 'light',
    surface: '#ffffff',
    border: '#d1d9e0',
    ink: '#1f2328',
    ink2: '#59636e',
    grid: '#eef1f4',
    axis: '#d1d9e0',
    accent: '#16a34a',
    accentInk: '#1a7f37',
    glow: '#16a34a',
    cat: ['#16a34a', '#257de0', '#e2621f', '#00a888', '#6a4ce2'],
    planet: ['#16a34a', '#257de0', '#4b2fb8'],
    other: '#a0a7ae',
    other2: '#d4d9de',
    status: { against: '#a3173a', careful: '#eda253', clear: '#3b8841' },
    sphere: ['#f6f8fa', '#ffffff'],
  },
};

export const VERDICTS = [
  { key: 'against', label: 'against' },
  { key: 'careful', label: 'careful' },
  { key: 'clear', label: 'clear' },
];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const int = (v) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);

export function fmt(n) {
  return Math.round(n).toLocaleString('en-US');
}

export function compact(n) {
  n = Math.round(n);
  if (n < 10000) return fmt(n);
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e5 ? 1 : 0).replace(/\.0$/, '') + 'K';
  return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
}

export function pct(part, whole) {
  if (!whole) return '0%';
  const p = (100 * part) / whole;
  if (p > 0 && p < 1) return 'under 1%';
  return Math.round(p) + '%';
}

export const r1 = (v) => Math.round(v * 10) / 10;
export const r2 = (v) => Math.round(v * 100) / 100;

// Mix a hex colour toward black (amt<0) or white (amt>0).
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round(r + (t - r) * p); g = Math.round(g + (t - g) * p); b = Math.round(b + (t - b) * p);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

export function dateLabel(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d)) return '';
  return d.toISOString().slice(0, 10);
}

// Card frame: surface, border, kicker, title, subtitle, footer.
// `body` is placed as-is; `css` is extra CSS. Every chart's motion lives in CSS
// so the reduced-motion query can switch all of it off.
export function frame({ w, h, theme: t, title, subtitle, desc, body, css = '', defs = '', footer = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<defs>${defs}</defs>
<style>
text{font-family:${FONT};fill:${t.ink}}
.k{font-family:${MONO};font-size:11px;letter-spacing:.14em;fill:${t.accentInk}}
.h{font-size:20px;font-weight:600}
.s{font-size:13px;fill:${t.ink2}}
.m{font-size:12px;fill:${t.ink2}}
.f{font-family:${MONO};font-size:10.5px;fill:${t.ink2}}
.n{font-variant-numeric:tabular-nums}
.live{animation:live 2.4s ease-in-out infinite}
@keyframes live{0%,100%{opacity:1}50%{opacity:.25}}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="14" fill="${t.surface}" stroke="${t.border}"/>
<text class="k" x="32" y="38">TOLL · ROBINHOOD CHAIN</text>
<text class="h" x="32" y="66">${esc(title)}</text>
<text class="s" x="32" y="88">${esc(subtitle)}</text>
${body}
${footer ? `<circle class="live" cx="${w - 32 - footer.length * 6 - 10}" cy="${h - 22}" r="3" fill="${t.accent}"/><text class="f" x="${w - 32}" y="${h - 18.5}" text-anchor="end">${esc(footer)}</text>` : ''}
</svg>
`;
}

export function footerText(data) {
  const d = dateLabel(data.generated_at);
  return d ? `t0ll.xyz · updated ${d} UTC` : 't0ll.xyz';
}
