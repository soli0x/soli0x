// 2. agents-planet: a slowly turning globe, one dot per agent (or per N agents).
//
// How the 3D works without JS: every latitude ring is a circle drawn in a
// "flattened" frame (translate to the ring centre, scale y by sin(tilt)). Spinning
// that circle with one CSS rotate moves every dot on the ring along its ellipse,
// exactly like a turning sphere. Dots are zero-length round-capped strokes with
// vector-effect="non-scaling-stroke", so they stay round under the squash, and a
// whole ring of one colour is a single <path>. Each ring is drawn twice, clipped
// to its back half (dim, behind a translucent body) and its front half (bright).
import { frame, esc, fmt, footerText, int, pct, r1 } from './common.mjs';

export const name = 'agents-planet';

const MAX_DOTS = 1500;
const TILT = 22 * Math.PI / 180;
const NOT_READ = /not[ _-]?read|unknown|unread|no data/i;

// Rows keep their own names and counts. Colour: the fixed palette in order;
// "not read"-like rows take the neutral grey; rows past the palette share a
// light neutral (`folded: true`) and the caller says so in words.
export function legendBuckets(rawBuckets, t, pal = t.cat) {
  const rows = (rawBuckets || []).map((b) => ({ key: String(b.key ?? b.label ?? ''), label: String(b.label ?? b.key ?? ''), count: int(b.count) }))
    .filter((b) => b.count > 0 && b.label);
  let slot = 0;
  const hue = [], neutral = [], folded = [];
  for (const b of rows) {
    if (NOT_READ.test(b.key) || NOT_READ.test(b.label)) neutral.push({ ...b, color: t.other });
    else if (slot < pal.length) hue.push({ ...b, color: pal[slot++] });
    else folded.push({ ...b, color: t.other2, folded: true });
  }
  return [...hue, ...folded, ...neutral];
}

export function render(data, t) {
  const a = data.agents;
  if (!a || !Array.isArray(a.buckets)) return null;
  const buckets = legendBuckets(a.buckets, t, t.planet);
  const sum = buckets.reduce((s, b) => s + b.count, 0);
  if (!sum) return null;
  const total = int(a.total) >= sum ? int(a.total) : sum;

  const per = sum <= MAX_DOTS ? 1 : Math.ceil(sum / MAX_DOTS);
  buckets.forEach((b) => { b.dots = Math.max(1, Math.round(b.count / per)); });
  const P = buckets.reduce((s, b) => s + b.dots, 0);

  const W = 1200, H = 560, cx = 316, cy = 322, R = 196, sT = Math.sin(TILT), cT = Math.cos(TILT);

  // --- slots on the sphere, ring by ring ---
  const step = Math.sqrt(4 * Math.PI / P);
  const K = Math.max(6, Math.round(Math.PI / step));
  const lats = Array.from({ length: K }, (_, i) => -Math.PI / 2 + (i + 0.5) * Math.PI / K);
  const ideal = lats.map((p) => Math.cos(p));
  const isum = ideal.reduce((s, v) => s + v, 0);
  const counts = ideal.map((v) => Math.floor((v / isum) * P));
  let rem = P - counts.reduce((s, v) => s + v, 0);
  ideal.map((v, i) => [(v / isum) * P - counts[i], i]).sort((x, y) => y[0] - x[0]).slice(0, rem).forEach(([, i]) => counts[i]++);

  const slots = [];
  lats.forEach((phi, ri) => {
    const n = counts[ri];
    const off = (ri * 2.39996) % (2 * Math.PI); // golden-angle stagger
    for (let k = 0; k < n; k++) {
      const lam = off + (k * 2 * Math.PI) / n;
      slots.push({ ri, lam });
    }
  });
  // Colour in short runs along each ring, always topping up the bucket that is
  // furthest behind its share, so every view of the globe shows true proportions.
  slots.sort((p, q) => p.ri - q.ri || p.lam - q.lam);
  const placed = buckets.map(() => 0);
  const RUN = 4;
  for (let si = 0; si < slots.length;) {
    let best = -1, bestDef = -Infinity;
    buckets.forEach((b, bi) => {
      if (placed[bi] >= b.dots) return;
      const def = (b.dots / P) * (si + RUN) - placed[bi] + (Math.sin(si * 12.9898 + bi * 78.233) * 0.5);
      if (def > bestDef) { bestDef = def; best = bi; }
    });
    for (let k = 0; k < RUN && si < slots.length && placed[best] < buckets[best].dots; k++) { slots[si++].b = best; placed[best]++; }
  }

  // --- paths per ring per bucket ---
  const rings = lats.map(() => buckets.map(() => ''));
  for (const s of slots) {
    const r = R * Math.cos(lats[s.ri]);
    rings[s.ri][s.b] += `M${r1(r * Math.cos(s.lam))} ${r1(r * Math.sin(s.lam))}h.01`;
  }
  const dotW = P > 1000 ? 3.4 : P > 400 ? 4 : 4.8;
  const layer = (clip, w, op) => lats.map((phi, ri) => {
    const paths = rings[ri].map((d, bi) => (d ? `<path d="${d}" stroke="${buckets[bi].color}" vector-effect="non-scaling-stroke"/>` : '')).join('');
    if (!paths) return '';
    const ry = r1(cy - R * Math.sin(phi) * cT);
    return `<g transform="translate(${cx} ${ry}) scale(1 ${sT.toFixed(4)})" clip-path="url(#${clip})"><g class="sp">${paths}</g></g>`;
  }).join('');

  const defs = `<radialGradient id="glow"><stop offset=".6" stop-color="${t.glow}" stop-opacity="${t.name === 'dark' ? 0.10 : 0.07}"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></radialGradient>
<radialGradient id="body" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="${t.sphere[0]}"/><stop offset="1" stop-color="${t.sphere[1]}"/></radialGradient>
<radialGradient id="limb" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="${t.surface}" stop-opacity="0"/><stop offset=".93" stop-color="${t.surface}" stop-opacity="${t.name === 'dark' ? 0.38 : 0.35}"/><stop offset="1" stop-color="${t.surface}" stop-opacity=".6"/></radialGradient>
<radialGradient id="spec" cx=".36" cy=".26" r=".5"><stop offset="0" stop-color="${t.name === 'dark' ? '#ffffff' : '#ffffff'}" stop-opacity="${t.name === 'dark' ? 0.06 : 0.35}"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
<clipPath id="bk"><rect x="${-R - 8}" y="${-R - 8}" width="${2 * R + 16}" height="${R + 8}"/></clipPath>
<clipPath id="fr"><rect x="${-R - 8}" y="0" width="${2 * R + 16}" height="${R + 8}"/></clipPath>`;

  const grid = [0.5, 0, -0.5].map((sy) => {
    const rr = R * Math.sqrt(1 - sy * sy), y = cy - R * sy * cT;
    return `<path d="M${r1(cx - rr)} ${r1(y)}a${r1(rr)} ${r1(rr * sT)} 0 0 0 ${r1(2 * rr)} 0" fill="none" stroke="${t.axis}" stroke-width="1" stroke-dasharray="2 5"/>`;
  }).join('');

  let body = `<circle cx="${cx}" cy="${cy}" r="${R * 1.3}" fill="url(#glow)"/>
<g fill="none" stroke-linecap="round" class="bk" stroke-width="${dotW * 0.75}" stroke-opacity=".5">${layer('bk')}</g>
<circle cx="${cx}" cy="${cy}" r="${R + 3}" fill="url(#body)" fill-opacity=".72"/>
${grid}
<g fill="none" stroke-linecap="round" class="fr" stroke-width="${dotW}">${layer('fr')}</g>
<circle cx="${cx}" cy="${cy}" r="${R + 4}" fill="url(#limb)"/>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#spec)"/>
<circle cx="${cx}" cy="${cy}" r="${R + 3}" fill="none" stroke="${t.axis}"/>`;

  // --- legend ---
  const LX = 640, LW = 528;
  body += `<text class="m" x="${LX}" y="146">agents read</text><text x="${LX}" y="186" style="font-size:38px;font-weight:600">${fmt(total)}</text>`;
  if (total > sum) body += `<text class="m" x="${LX + 200}" y="186">${fmt(total - sum)} not in a bucket</text>`;
  const rowH = Math.min(54, (buckets.some((b) => b.folded) ? 240 : 270) / buckets.length);
  buckets.forEach((b, i) => {
    const y = 236 + i * rowH;
    const bw = Math.max(3, (LW - 0) * (b.count / sum));
    body += `<g class="row" style="animation-delay:${(0.2 + i * 0.12).toFixed(2)}s">
<circle cx="${LX + 5}" cy="${y - 4}" r="5" fill="${b.color}"/>
<text x="${LX + 20}" y="${y}" style="font-size:14px">${esc(b.label)}</text>
<text class="n" x="${LX + LW}" y="${y}" text-anchor="end" style="font-size:14px;font-weight:600">${fmt(b.count)}<tspan class="m" dx="8">${pct(b.count, sum)}</tspan></text>
<rect x="${LX}" y="${y + 10}" width="${LW}" height="6" rx="3" fill="${t.grid}"/>
<rect class="bar" x="${LX}" y="${y + 10}" width="${r1(bw)}" height="6" rx="3" fill="${b.color}"/></g>`;
  });

  const css = `.sp{animation:spin 96s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
.row{animation:fade .9s ease-out both}@keyframes fade{from{opacity:0}to{opacity:1}}
.bar{transform-box:fill-box;transform-origin:0 50%;animation:grow 1.4s cubic-bezier(.2,.8,.2,1) .3s both}@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;

  const unit = per === 1 ? 'one dot = one agent' : `one dot = ${fmt(per)} agents`;
  const nf = buckets.filter((b) => b.folded).length;
  if (nf) body += `<text class="m" x="${LX}" y="${r1(236 + (buckets.length - 1) * rowH + 46)}">Light grey rows share one colour on the globe; their counts stay exact.</text>`;
  const desc = `A turning globe of ${fmt(total)} ERC-8004 agents on Robinhood Chain, ${unit}, coloured by census state. ` +
    buckets.map((b) => `${b.label}: ${fmt(b.count)}`).join('; ') + '.';
  return frame({
    w: W, h: H, theme: t,
    title: 'Every ERC-8004 agent on Robinhood Chain',
    subtitle: `${unit[0].toUpperCase() + unit.slice(1)}, coloured by what Toll could read from its card and payee · full census from Toll’s engine.`,
    desc, body, css, defs, footer: footerText(data),
  });
}
