// Tiny DOM helpers (no framework). The UI layer never imports Three.js.

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const cents = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmt = (n) => number.format(n);
// Money keeps full precision in state; show whole dollars plainly and fractions as two decimals (GDD p.09).
export const fmtMoney = (n) => Math.abs(n - Math.round(n)) < 0.005 ? number.format(Math.round(n)) : cents.format(n);
export const signedMoney = (n) => Math.abs(n) < 0.005 ? '$0' : `${n > 0 ? '+' : '−'}$${fmtMoney(Math.abs(n))}`;
