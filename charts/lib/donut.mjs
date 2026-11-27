// 5. hooks-donut: a tilted, slowly spinning 3D ring of v4 hook buckets.
// The ring is drawn flat (a circle) inside scale(1, tilt) and spun with one CSS
// rotate; stacked darker copies underneath give it a solid side wall.
import { frame, esc, fmt, footerText, int, pct, r1, shade } from './common.mjs';
import { legendBuckets } from './planet.mjs';

export const name = 'hooks-donut';

export function render(data, t) {
  const hk = data.hooks;
  if (!hk || !Array.isArray(hk.buckets)) return null;
  let buckets = legendBuckets(hk.buckets, t);
  const folded = buckets.filter((b) => b.folded);
  if (folded.length > 1) {
    const at = buckets.indexOf(folded[0]);
    buckets = buckets.filter((b) => !b.folded);
    buckets.splice(at, 0, { label: `${folded.length} other kinds`, count: folded.reduce((s, b) => s + b.count, 0), color: t.other2 });
  }
  const sum = buckets.reduce((s, b) => s + b.count, 0);
  if (!sum) return null;
  const total = int(hk.total) >= sum ? int(hk.total) : sum;

  const W = 1200, H = 500, cx = 316, cy = 282, RO = 196, RI = 112, S = 0.42, DEPTH = 30, STEP = 2.5;
  const arc = (a0, a1, ro, ri) => {
    const p = (r, a) => `${r1(r * Math.cos(a))} ${r1(r * Math.sin(a))}`;
    const big = a1 - a0 > Math.PI ? 1 : 0;
    if (a1 - a0 >= 2 * Math.PI - 1e-6) { // full ring
      return `M${ro} 0A${ro} ${ro} 0 1 1 ${-ro} 0A${ro} ${ro} 0 1 1 ${ro} 0ZM${ri} 0A${ri} ${ri} 0 1 0 ${-ri} 0A${ri} ${ri} 0 1 0 ${ri} 0Z`;
    }
    return `M${p(ro, a0)}A${ro} ${ro} 0 ${big} 1 ${p(ro, a1)}L${p(ri, a1)}A${ri} ${ri} 0 ${big} 0 ${p(ri, a0)}Z`;
  };
  let a = -Math.PI / 2;
  const segs = buckets.map((b) => { const a0 = a; a += (b.count / sum) * 2 * Math.PI; return { ...b, d: arc(a0, a, RO, RI) }; });

  const ring = (fill, gap) => `<g class="sp">${segs.map((s) => `<path d="${s.d}" fill="${fill(s.color)}" stroke="${gap || fill(s.color)}" stroke-width="${gap ? 2 : 1}" fill-rule="evenodd" vector-effect="non-scaling-stroke"/>`).join('')}</g>`;
  let disc = '';
  for (let k = DEPTH; k > 0; k -= STEP) {
    const dk = -0.3 - 0.25 * (k / DEPTH);
    disc += `<g transform="translate(${cx} ${r1(cy + k)}) scale(1 ${S})">${ring((c) => shade(c, dk), null)}</g>`;
  }
  disc += `<g transform="translate(${cx} ${cy}) scale(1 ${S})">${ring((c) => c, t.surface)}</g>`;

  let body = `<g class="disc">${disc}</g>`;
  body += `<text x="${cx}" y="${cy + 6}" text-anchor="middle" style="font-size:30px;font-weight:600">${fmt(total)}</text>`;
  body += `<text class="m" x="${cx}" y="${cy + 24}" text-anchor="middle">hooks</text>`;

  const LX = 640, LW = 528;
  if (total > sum) body += `<text class="m" x="${LX}" y="440">${fmt(total - sum)} hooks not sorted into a bucket yet</text>`;
  const rowH = Math.min(56, 300 / buckets.length);
  const y0 = 282 - ((buckets.length - 1) * rowH) / 2;
  buckets.forEach((b, i) => {
    const y = r1(y0 + i * rowH);
    body += `<g class="row" style="animation-delay:${(0.2 + i * 0.12).toFixed(2)}s">
<rect x="${LX}" y="${y - 9}" width="10" height="10" rx="2" fill="${b.color}"/>
<text x="${LX + 20}" y="${y}" style="font-size:14px">${esc(b.label)}</text>
<text class="n" x="${LX + LW}" y="${y}" text-anchor="end" style="font-size:14px;font-weight:600">${fmt(b.count)}<tspan class="m" dx="8">${pct(b.count, sum)}</tspan></text>
<rect x="${LX}" y="${y + 10}" width="${LW}" height="6" rx="3" fill="${t.grid}"/>
<rect class="bar" x="${LX}" y="${y + 10}" width="${r1(Math.max(3, LW * b.count / sum))}" height="6" rx="3" fill="${b.color}"/></g>`;
  });

  const css = `.sp{animation:spin 60s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
.disc{animation:fade 1.2s ease-out both}
.row{animation:fade .9s ease-out both}@keyframes fade{from{opacity:0}to{opacity:1}}
.bar{transform-box:fill-box;transform-origin:0 50%;animation:grow 1.4s cubic-bezier(.2,.8,.2,1) .3s both}@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;

  const desc = `Spinning ring of ${fmt(total)} Uniswap v4 hooks on Robinhood Chain, one slice per bucket. ` +
    buckets.map((b) => `${b.label}: ${fmt(b.count)} (${pct(b.count, sum)})`).join('; ') + '.';
  return frame({
    w: W, h: H, theme: t,
    title: 'Uniswap v4 hooks on Robinhood Chain, by what they can do',
    subtitle: `One slice per power a hook’s code gives it, sized by number of hooks · from Toll’s last full hook census${hk.as_of ? ` (${hk.as_of})` : ''}.`,
    desc, body, css, footer: footerText(data),
  });
}
