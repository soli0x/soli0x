// 4. verdict-river: stacked area of Toll's daily verdicts. One y-axis, direct
// labels at the right end, the latest day's total called out. A one-shot
// left-to-right reveal, then the latest point breathes.
import { frame, esc, fmt, compact, footerText, int, r1, VERDICTS } from './common.mjs';

export const name = 'verdict-river';

function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

// monotone cubic (Fritsch-Carlson) through points -> path commands after the first M
function monotone(pts) {
  const n = pts.length;
  if (n < 2) return '';
  if (n === 2) return `L${r1(pts[1][0])} ${r1(pts[1][1])}`;
  const dx = [], dy = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = pts[i + 1][1] - pts[i][1]; m[i] = dy[i] / dx[i]; }
  const tg = [m[0]];
  for (let i = 1; i < n - 1; i++) tg[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  tg[n - 1] = m[n - 2];
  let d = '';
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${r1(pts[i][0] + h)} ${r1(pts[i][1] + tg[i] * h)} ${r1(pts[i + 1][0] - h)} ${r1(pts[i + 1][1] - tg[i + 1] * h)} ${r1(pts[i + 1][0])} ${r1(pts[i + 1][1])}`;
  }
  return d;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dlab = (s) => { const [, mo, d] = s.split('-').map(Number); return `${MON[mo - 1]} ${d}`; };

export function render(data, t) {
  const rows = (Array.isArray(data.verdicts_daily) ? data.verdicts_daily : [])
    .filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.day)))
    .map((r) => ({ day: String(r.day), against: int(r.against), careful: int(r.careful), clear: int(r.clear) }))
    .sort((a, b) => (a.day < b.day ? -1 : 1))
    .slice(-30);
  if (rows.length < 2 || rows.every((r) => r.against + r.careful + r.clear === 0)) return null;

  const W = 1200, H = 440;
  const L = 84, Rr = W - 190, T = 128, B = H - 72;
  const tot = rows.map((r) => r.against + r.careful + r.clear);
  const ymax = niceMax(Math.max(...tot));
  const X = (i) => L + ((Rr - L) * i) / (rows.length - 1);
  const Y = (v) => B - ((B - T) * v) / ymax;

  let body = '';
  // grid + y ticks
  for (let k = 0; k <= 4; k++) {
    const v = (ymax * k) / 4, y = r1(Y(v));
    body += `<line x1="${L}" y1="${y}" x2="${Rr}" y2="${y}" stroke="${k ? t.grid : t.axis}"/>`;
    body += `<text class="m n" x="${L - 10}" y="${y + 4}" text-anchor="end">${ymax >= 10000 ? compact(v) : fmt(v)}</text>`;
  }
  // x labels: first, ~middle, last
  const xi = [...new Set([0, Math.round((rows.length - 1) / 2), rows.length - 1])];
  xi.forEach((i) => {
    body += `<text class="m" x="${r1(X(i))}" y="${B + 22}" text-anchor="${i === 0 ? 'start' : i === rows.length - 1 ? 'end' : 'middle'}">${dlab(rows[i].day)}</text>`;
  });

  // stacked layers: against at the baseline, then careful, then clear
  const cum = rows.map(() => 0);
  const layers = VERDICTS.map((v) => {
    const lower = rows.map((r, i) => [X(i), Y(cum[i])]);
    rows.forEach((r, i) => { cum[i] += r[v.key]; });
    const upper = rows.map((r, i) => [X(i), Y(cum[i])]);
    return { ...v, lower, upper, last: rows[rows.length - 1][v.key], lastMid: (lower[lower.length - 1][1] + upper[upper.length - 1][1]) / 2 };
  });
  let areas = '';
  layers.forEach((ly) => {
    const up = ly.upper, lo = ly.lower.slice().reverse();
    const d = `M${r1(up[0][0])} ${r1(up[0][1])}${monotone(up)}L${r1(lo[0][0])} ${r1(lo[0][1])}${monotone(lo)}Z`;
    areas += `<path d="${d}" fill="${t.status[ly.key]}" fill-opacity="${t.name === 'dark' ? 0.86 : 0.9}"/>`;
    // 2px surface gap on top of each band
    areas += `<path d="M${r1(up[0][0])} ${r1(up[0][1])}${monotone(up)}" fill="none" stroke="${t.surface}" stroke-width="2"/>`;
  });
  const defs = `<clipPath id="plot"><rect x="${L - 2}" y="${T - 20}" width="${Rr - L + 4}" height="${B - T + 22}"/></clipPath>`;
  body += `<g clip-path="url(#plot)">${areas}<rect class="cover" opacity="0" x="${L - 2}" y="${T - 20}" width="${Rr - L + 4}" height="${B - T + 20}" fill="${t.surface}"/></g>`;

  // right-end direct labels with leader lines; push apart if they collide
  const lab = layers.map((ly) => ({ ...ly, y: ly.lastMid }));
  lab.sort((a, b) => b.y - a.y); // bottom first
  for (let i = 1; i < lab.length; i++) if (lab[i - 1].y - lab[i].y < 20) lab[i].y = lab[i - 1].y - 20;
  for (let i = lab.length - 2; i >= 0; i--) if (lab[i].y > B) lab[i].y = B;
  const ex = Rr + 6, tx = Rr + 30;
  lab.forEach((ly) => {
    body += `<g class="lbl"><path d="M${ex} ${r1(ly.lastMid)}L${tx - 14} ${r1(ly.y)}" fill="none" stroke="${t.axis}"/>`;
    body += `<rect x="${tx - 10}" y="${r1(ly.y - 5)}" width="10" height="10" rx="2" fill="${t.status[ly.key]}"/>`;
    body += `<text x="${tx + 6}" y="${r1(ly.y + 4.5)}" style="font-size:13px">${ly.label} <tspan class="n" font-weight="600">${fmt(ly.last)}</tspan></text></g>`;
  });

  // latest total callout
  const li = rows.length - 1, lt = tot[li];
  const cyT = r1(Y(lt));
  body += `<line x1="${r1(X(li))}" y1="${cyT}" x2="${r1(X(li))}" y2="${T - 16}" stroke="${t.axis}" stroke-dasharray="2 3"/>`;
  body += `<circle class="pulse" cx="${r1(X(li))}" cy="${cyT}" r="7" fill="${t.ink}" fill-opacity=".18"/><circle cx="${r1(X(li))}" cy="${cyT}" r="3.5" fill="${t.ink}" stroke="${t.surface}" stroke-width="2"/>`;
  body += `<text x="${r1(X(li)) - 8}" y="${T - 22}" text-anchor="end" style="font-size:13px"><tspan class="n" font-weight="600">${fmt(lt)}</tspan><tspan class="m"> verdicts on ${dlab(rows[li].day)}</tspan></text>`;

  const css = `.cover{transform-box:fill-box;transform-origin:100% 50%;animation:reveal 2.4s cubic-bezier(.4,0,.2,1) .2s both}
@keyframes reveal{from{transform:scaleX(1);opacity:1}to{transform:scaleX(0);opacity:1}}
.lbl{animation:fade .8s ease-out 2.3s both}@keyframes fade{from{opacity:0}to{opacity:1}}
.pulse{transform-box:fill-box;transform-origin:50% 50%;animation:pulse 2.8s ease-in-out 2.6s infinite}
@keyframes pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.9);opacity:.2}}`;

  const sums = VERDICTS.map((v) => rows.reduce((s, r) => s + r[v.key], 0));
  const desc = `Stacked area of Toll's daily coin verdicts, ${rows[0].day} to ${rows[li].day}. Totals: ` +
    VERDICTS.map((v, i) => `${v.label} ${fmt(sums[i])}`).join(', ') + `. Latest day ${rows[li].day}: ${fmt(lt)} verdicts.`;
  return frame({
    w: W, h: H, theme: t,
    title: 'Toll’s verdicts, day by day',
    subtitle: `Each band is one verdict, its height the coins Toll scored that day · last ${rows.length} days, UTC, from Toll’s engine.`,
    desc, body, css, defs, footer: footerText(data),
  });
}
