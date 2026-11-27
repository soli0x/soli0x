// 3. launch-city: one isometric district per launchpad. One tower = N launches
// (the last tower is cut to the remainder), towers coloured by Toll's verdict
// share; launches Toll has no verdict for stay grey. Towers rise once, then rest.
import { frame, esc, fmt, footerText, int, pct, r1, shade, VERDICTS } from './common.mjs';

export const name = 'launch-city';

function niceUnit(x) {
  if (x <= 1) return 1;
  const p = 10 ** Math.floor(Math.log10(x));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= x && Number.isInteger(m * p)) return m * p;
  return 10 * p;
}

// largest-remainder split of n towers over weights
function split(n, weights) {
  const s = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => (w / s) * n), out = raw.map(Math.floor);
  let rem = n - out.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, rem).forEach(([, i]) => out[i]++);
  return out;
}

export function render(data, t) {
  let pads = (Array.isArray(data.launchpads) ? data.launchpads : [])
    .map((p) => ({ name: String(p.name ?? ''), L: int(p.launches_7d), against: int(p.against), careful: int(p.careful), clear: int(p.clear) }))
    .filter((p) => p.name && p.L > 0)
    .sort((a, b) => b.L - a.L);
  if (!pads.length) return null;
  if (pads.length > 6) {
    const rest = pads.slice(5);
    pads = pads.slice(0, 5);
    pads.push(rest.reduce((o, p) => ({ ...o, L: o.L + p.L, against: o.against + p.against, careful: o.careful + p.careful, clear: o.clear + p.clear }),
      { name: `${rest.length} other pads`, L: 0, against: 0, careful: 0, clear: 0 }));
  }

  const W = 1200, H = 540, X0 = 32, X1 = W - 32;
  const maxL = Math.max(...pads.map((p) => p.L));
  const unit = niceUnit(maxL / 40);
  const colW = (X1 - X0) / pads.length;
  const gMax = Math.ceil(Math.sqrt(Math.ceil(maxL / unit)));
  const a = Math.min(15, (colW - 24) / (2 * gMax)); // iso half-width of one cell
  const baseY = 398;
  const b = a * 0.74, H0 = Math.max(60, Math.min(112, baseY - gMax * a - 150));
  const neutral = t.other;
  let body = '', anyUnchecked = false, delayBase = 0.1;

  const colors = { against: t.status.against, careful: t.status.careful, clear: t.status.clear, none: neutral };

  pads.forEach((p, pi) => {
    const n = Math.ceil(p.L / unit);
    const g = Math.ceil(Math.sqrt(n));
    const ocx = X0 + (pi + 0.5) * colW;
    const oy = baseY - g * a; // top corner of the plate
    const checked = Math.min(p.L, p.against + p.careful + p.clear);
    const unchecked = p.L - checked;
    if (unchecked > 0) anyUnchecked = true;
    // scale verdicts down if they overshoot launches
    const k = p.against + p.careful + p.clear > p.L ? p.L / (p.against + p.careful + p.clear) : 1;
    const tw = split(n, [p.against * k, p.careful * k, p.clear * k, unchecked]);
    const kinds = [];
    ['against', 'careful', 'clear', 'none'].forEach((kk, i) => { for (let q = 0; q < tw[i]; q++) kinds.push(kk); });

    // cells front (largest i+j) to back; assign kinds in that order
    const cells = [];
    for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) cells.push([i, j]);
    cells.sort((u, v) => (v[0] + v[1]) - (u[0] + u[1]) || Math.abs(u[0] - u[1]) - Math.abs(v[0] - v[1]));
    const towers = cells.slice(0, n).map((c, idx) => ({ i: c[0], j: c[1], kind: kinds[idx] }));
    // the cut tower (remainder) goes to the back-most occupied cell
    const fullH = p.L % unit === 0 ? 1 : (p.L % unit) / unit;
    towers[towers.length - 1].h = H0 * Math.max(0.12, fullH);
    // draw back to front
    towers.sort((u, v) => (u.i + u.j) - (v.i + v.j) || u.i - v.i);

    // plate
    const P = (i, j) => [ocx + (i - j) * a, oy + (i + j) * a / 2];
    const [tx, ty] = P(0, 0), [rx, ry] = P(g, 0), [bx, by] = P(g, g), [lx, ly] = P(0, g);
    body += `<path d="M${r1(tx)} ${r1(ty)}L${r1(rx)} ${r1(ry)}L${r1(bx)} ${r1(by)}L${r1(lx)} ${r1(ly)}Z" fill="${t.grid}" stroke="${t.axis}" stroke-width="1"/>`;
    body += `<path d="M${r1(lx)} ${r1(ly)}L${r1(bx)} ${r1(by)}L${r1(rx)} ${r1(ry)}v4L${r1(bx)} ${r1(by + 4)}L${r1(lx)} ${r1(ly + 4)}Z" fill="${t.axis}" opacity=".6"/>`;

    towers.forEach((tw2, idx) => {
      const h = r1(tw2.h ?? H0);
      const [px, py0] = P(tw2.i + 0.5, tw2.j + 0.5);
      const py = r1(py0), x = r1(px);
      const c = colors[tw2.kind];
      const top = `M${x} ${r1(py - h - b / 2)}l${r1(b)} ${r1(b / 2)}l${r1(-b)} ${r1(b / 2)}l${r1(-b)} ${r1(-b / 2)}Z`;
      const left = `M${r1(px - b)} ${r1(py - h)}l${r1(b)} ${r1(b / 2)}v${h}l${r1(-b)} ${r1(-b / 2)}Z`;
      const right = `M${x} ${r1(py - h + b / 2)}l${r1(b)} ${r1(-b / 2)}v${h}l${r1(-b)} ${r1(b / 2)}Z`;
      const delay = (delayBase + pi * 0.18 + idx * 0.035).toFixed(2);
      body += `<g class="tw" style="animation-delay:${delay}s"><path d="${left}" fill="${shade(c, -0.22)}"/><path d="${right}" fill="${shade(c, -0.4)}"/><path d="${top}" fill="${c}"/></g>`;
    });

    const ly2 = baseY + 34;
    body += `<text x="${r1(ocx)}" y="${ly2}" text-anchor="middle" style="font-size:14px;font-weight:600">${esc(p.name.length > 22 ? p.name.slice(0, 21) + '…' : p.name)}</text>`;
    body += `<text class="m n" x="${r1(ocx)}" y="${ly2 + 19}" text-anchor="middle">${fmt(p.L)} launches</text>`;
    body += `<text class="m" x="${r1(ocx)}" y="${ly2 + 37}" text-anchor="middle">${checked ? `${pct(p.against * k, p.L)} against · ${pct(p.clear * k, p.L)} clear` : 'no verdicts yet'}</text>`;
  });

  // legend, top right
  const items = [...VERDICTS.map((v) => ({ label: v.label, c: t.status[v.key] })), ...(anyUnchecked ? [{ label: 'no verdict', c: neutral }] : [])];
  let lx = X1;
  const leg = items.slice().reverse().map((it) => {
    const wTxt = it.label.length * 7 + 8;
    lx -= wTxt + 16;
    const s = `<rect x="${r1(lx)}" y="56" width="10" height="10" rx="2" fill="${it.c}"/><text class="m" x="${r1(lx + 15)}" y="65">${it.label}</text>`;
    lx -= 12;
    return s;
  }).join('');
  body += leg;

  const css = `.tw{transform-box:fill-box;transform-origin:50% 100%;animation:rise 1.1s cubic-bezier(.2,.9,.25,1.05) both}
@keyframes rise{from{transform:scaleY(0);opacity:0}30%{opacity:1}to{transform:scaleY(1);opacity:1}}`;

  const desc = `Isometric city, one district per launchpad, one tower = ${fmt(unit)} launch${unit > 1 ? 'es' : ''} in the last 7 days, coloured by Toll verdict. ` +
    pads.map((p) => `${p.name}: ${fmt(p.L)} launches, ${fmt(p.against)} against, ${fmt(p.careful)} careful, ${fmt(p.clear)} clear`).join('; ') + '.';
  return frame({
    w: W, h: H, theme: t,
    title: 'Launches by launchpad, and how they checked out',
    subtitle: `One tower = ${fmt(unit)} launch${unit > 1 ? 'es' : ''} (last tower cut to the rest), coloured by Toll’s verdict · last 7 days, from Toll’s engine.`,
    desc, body, css, footer: footerText(data),
  });
}
