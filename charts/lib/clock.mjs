// 6. launch-clock: punchcard of launches by weekday x hour (UTC), dot area by count.
// Dots pop in once; a faint band then sweeps the hours on a loop.
import { frame, fmt, footerText, int, r1 } from './common.mjs';

export const name = 'launch-clock';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const hh = (h) => String(h % 24).padStart(2, '0') + ':00';

function niceStep(v) {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, v)));
  for (const m of [1, 2, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

export function render(data, t) {
  const pc = data.punchcard;
  if (!Array.isArray(pc) || pc.length !== 7 || !pc.every((r) => Array.isArray(r) && r.length === 24)) return null;
  const g = pc.map((r) => r.map(int));
  let max = 0, bd = 0, bh = 0, sum = 0;
  g.forEach((r, d) => r.forEach((v, h) => { sum += v; if (v > max) { max = v; bd = d; bh = h; } }));
  if (!max) return null;

  const W = 1200, H = 476, L = 96, R = 1168, T = 136, rowH = 34;
  const colW = (R - L) / 24, rmax = Math.min(colW, rowH) / 2 - 1.5;
  const X = (h) => L + colW * (h + 0.5), Y = (d) => T + rowH * (d + 0.5);
  const rad = (v) => (v ? Math.max(1.6, Math.sqrt(v / max) * rmax) : 0);

  let body = `<rect class="sweep" opacity="0" x="${L}" y="${T - 4}" width="${r1(colW)}" height="${rowH * 7 + 8}" rx="6" fill="${t.accent}" fill-opacity="${t.name === 'dark' ? 0.07 : 0.08}"/>`;
  DAYS.forEach((d, i) => { body += `<text class="m" x="${L - 18}" y="${r1(Y(i) + 4)}" text-anchor="end">${d}</text>`; });
  for (let h = 0; h < 24; h += 3) body += `<text class="m n" x="${r1(X(h))}" y="${T + rowH * 7 + 24}" text-anchor="middle">${String(h).padStart(2, '0')}</text>`;
  body += `<text class="m" x="${R}" y="${T + rowH * 7 + 24}" text-anchor="end">hour, UTC</text>`;

  let dots = '';
  g.forEach((r, d) => r.forEach((v, h) => {
    const x = r1(X(h)), y = r1(Y(d));
    if (!v) { dots += `<circle cx="${x}" cy="${y}" r="1.2" fill="${t.axis}"/>`; return; }
    dots += `<circle class="p" style="animation-delay:${(0.1 + h * 0.045 + d * 0.02).toFixed(2)}s" cx="${x}" cy="${y}" r="${r1(rad(v))}" fill="${t.accent}" fill-opacity="${r1(0.45 + 0.55 * Math.sqrt(v / max))}"/>`;
  }));
  body += dots;
  // busiest slot
  body += `<circle cx="${r1(X(bh))}" cy="${r1(Y(bd))}" r="${r1(rmax + 4)}" fill="none" stroke="${t.ink}" stroke-width="1.5"/>`;

  // size key, bottom left
  const step = niceStep(max / 3);
  const keys = [step, Math.min(max, step * 2), max].filter((v, i, a) => v > 0 && a.indexOf(v) === i);
  let kx = L;
  const ky = H - 30;
  body += `<text class="m" x="${kx}" y="${ky + 4}">launches per hour</text>`;
  kx += 124;
  keys.forEach((v) => {
    const rr = rad(v);
    body += `<circle cx="${r1(kx + rr)}" cy="${ky}" r="${r1(rr)}" fill="${t.accent}" fill-opacity="${r1(0.45 + 0.55 * Math.sqrt(v / max))}"/>`;
    body += `<text class="m n" x="${r1(kx + 2 * rr + 6)}" y="${ky + 4}">${fmt(v)}</text>`;
    kx += 2 * rr + 18 + String(fmt(v)).length * 7.5;
  });
  body += `<circle cx="${r1(kx + 8)}" cy="${ky}" r="7" fill="none" stroke="${t.ink}" stroke-width="1.5"/><text class="m" x="${r1(kx + 22)}" y="${ky + 4}">busiest hour</text>`;

  const css = `.p{transform-box:fill-box;transform-origin:50% 50%;animation:pop .7s cubic-bezier(.3,1.5,.5,1) both}
@keyframes pop{from{transform:scale(0)}to{transform:scale(1)}}
.sweep{animation:sweep 24s linear 1.4s infinite;opacity:0}
@keyframes sweep{0%{transform:translateX(0);opacity:0}3%{opacity:1}97%{opacity:1}100%{transform:translateX(${r1(colW * 23)}px);opacity:0}}`;

  const desc = `Punchcard of ${fmt(sum)} Robinhood Chain launches by weekday and hour UTC over the last 30 days. Busiest: ${DAYS_LONG[bd]} ${hh(bh)}-${hh(bh + 1)} UTC with ${fmt(max)} launches.`;
  return frame({
    w: W, h: H, theme: t,
    title: 'When Robinhood Chain launches',
    subtitle: `One dot = one weekday-hour, area by launches · busiest: ${DAYS[bd]} ${hh(bh)}–${hh(bh + 1)} UTC (${fmt(max)}) · last 30 days, from Toll’s engine.`,
    desc, body, css, footer: footerText(data),
  });
}
