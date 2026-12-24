// Small SVG charts. Colours come from CSS variables so both themes stay in step.
import { esc, money } from './ui.js';

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
}
const col = (x, y, w, base) => { // rounded top, square at the baseline
  const h = base - y, r = Math.min(4, w / 2, h);
  return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z`;
};

// groups: [{ label, tip, values: [n, ...] }]; series: [{ name, color }]
export function columns(groups, series, { width = 640, height = 200, every = 1, label = '' } = {}) {
  const L = 46, B = 24, T = 10, R = 4;
  const max = niceMax(Math.max(...groups.flatMap((g) => g.values)));
  const base = height - B, slot = (width - L - R) / groups.length;
  const gap = 2, n = series.length;
  const w = Math.max(2, Math.min(24, (slot * 0.72 - gap * (n - 1)) / n));
  const y = (v) => base - (v / max) * (base - T);
  const ticks = [0, max / 2, max].map((v) => `<line class="${v ? 'grid' : 'base'}" x1="${L}" x2="${width - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(money(v, { compact: true }))}</text>`).join('');
  const marks = groups.map((g, i) => {
    const x0 = L + slot * i + (slot - (w * n + gap * (n - 1))) / 2;
    return `<g class="hit" tabindex="0" role="img" aria-label="${esc(g.tip)}" data-tip="${esc(g.tip)}"><rect x="${L + slot * i}" y="${T}" width="${slot}" height="${base - T}" fill="transparent"/>${
      g.values.map((v, k) => (v > 0 ? `<path d="${col(x0 + k * (w + gap), Math.min(y(v), base - 2), w, base)}" fill="var(${series[k].color})"/>` : '')).join('')}</g>${
      i % every === 0 ? `<text x="${L + slot * (i + 0.5)}" y="${height - 6}" text-anchor="middle">${esc(g.label)}</text>` : ''}`;
  }).join('');
  const legend = n > 1 ? `<div class="legend">${series.map((s) => `<span><i style="background:var(${s.color})"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return `${legend}<svg class="chart" viewBox="0 0 ${width} ${height}" role="group" aria-label="${esc(label)}">${ticks}${marks}</svg>`;
}

export const table = (head, rows) => `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

// One shared tooltip for anything with data-tip, by pointer or keyboard focus.
export function initTips() {
  const tip = document.createElement('div');
  tip.className = 'tip'; tip.hidden = true;
  document.body.append(tip);
  const show = (e) => {
    const el = e.target.closest?.('[data-tip]');
    if (!el) { tip.hidden = true; return; }
    tip.textContent = el.dataset.tip; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 6)}px`;
  };
  for (const ev of ['pointerover', 'pointerdown', 'focusin']) document.addEventListener(ev, show);
  document.addEventListener('scroll', () => { tip.hidden = true; }, true);
}
