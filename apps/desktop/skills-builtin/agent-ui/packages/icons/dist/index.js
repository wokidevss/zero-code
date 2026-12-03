import { icons } from './icons.js';
export { icons };

export function compose(rec, variant, id) {
  const [P = '', Q = '', F = '', S = '', eo = 0, cut = '', oP = '', oQ = '', oF = '', oS = ''] = rec;
  const duo = variant === 'duotone';
  const layer = (p, q, f, s, e) => {
    let o = '';
    if (duo) {
      if (s) o += '<path class="duet-s" d="' + s + '" fill="currentColor" stroke="none" opacity=".3"' + (e ? ' fill-rule="evenodd"' : '') + '/>';
      if (q) o += '<path class="duet-s" d="' + q + '" opacity=".45"/>';
      if (p) o += '<path d="' + p + '"/>';
    } else if (p || q) o += '<path d="' + p + q + '"/>';
    if (f) o += '<path d="' + f + '" fill="currentColor" stroke="none"/>';
    return o;
  };
  const base = layer(P, Q, F, S, eo);
  if (!cut) return base;
  return '<mask id="' + id + '"><rect width="24" height="24" fill="#fff" stroke="none"/>' + cut + '</mask><g mask="url(#' + id + ')">' + base + '</g>' + layer(oP, oQ, oF, oS, 0);
}

let uid = 0;
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
/** Inner SVG markup of an icon. variant: "stroke" (default) | "duotone" */
export function body(name, variant = 'stroke') {
  const r = icons[name];
  if (!r) throw new Error('Duet: unknown icon "' + name + '"');
  return compose(r, variant, 'duet-' + name + '-' + (++uid));
}
/**
 * Full SVG string.
 * opts: size (24) · strokeWidth (1.5) · variant ("stroke" | "duotone") · color · secondary · class · title
 * Without a title the icon is decorative (aria-hidden).
 */
export function svg(name, opts = {}) {
  const { size = 24, strokeWidth = 1.5, variant = 'stroke', color, secondary, title } = opts;
  const style = [color && 'color:' + color, secondary && '--duet-secondary:' + secondary].filter(Boolean).join(';');
  const a = { xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': strokeWidth, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'duet duet-' + name + (opts.class ? ' ' + opts.class : '') };
  if (style) a.style = style;
  if (title) { a.role = 'img'; a['aria-label'] = title; } else a['aria-hidden'] = 'true';
  return '<svg ' + Object.entries(a).map(([k, v]) => k + '="' + esc(v) + '"').join(' ') + '>' + (title ? '<title>' + esc(title) + '</title>' : '') + body(name, variant) + '</svg>';
}
/** Swap every <i data-duet="name"> inside root for its SVG. Reads data-size, data-stroke, data-variant, aria-label. */
export function replace(root = document, selector = '[data-duet]') {
  root.querySelectorAll(selector).forEach((el) => {
    const name = el.getAttribute('data-duet');
    if (!icons[name]) return;
    const t = document.createElement('template');
    t.innerHTML = svg(name, {
      size: el.getAttribute('data-size') || undefined,
      strokeWidth: el.getAttribute('data-stroke') || undefined,
      variant: el.getAttribute('data-variant') || undefined,
      title: el.getAttribute('aria-label') || undefined,
      class: el.getAttribute('class') || undefined,
    });
    el.replaceWith(t.content.firstChild);
  });
}
/** Registers <duet-icon name="home" size="20" stroke="1.5" variant="duotone" label="Home">. */
export function defineElement(tag = 'duet-icon') {
  if (typeof customElements === 'undefined' || customElements.get(tag)) return;
  customElements.define(tag, class extends HTMLElement {
    static get observedAttributes() { return ['name', 'size', 'stroke', 'variant', 'label']; }
    connectedCallback() { this.render(); }
    attributeChangedCallback() { if (this.isConnected) this.render(); }
    render() {
      const n = this.getAttribute('name');
      if (!icons[n]) { this.innerHTML = ''; return; }
      this.style.display ||= 'inline-flex';
      this.innerHTML = svg(n, { size: this.getAttribute('size') || '1em', strokeWidth: this.getAttribute('stroke') || 1.5, variant: this.getAttribute('variant') || 'stroke', title: this.getAttribute('label') || undefined });
    }
  });
}
export const names = Object.keys(icons);

export const css = ".duet .duet-s{color:var(--duet-secondary,currentColor)}";
