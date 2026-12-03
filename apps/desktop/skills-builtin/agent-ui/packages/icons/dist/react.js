import { createElement, useMemo } from 'react';
import { body } from './index.js';
/** <DuetIcon name="home" size={20} strokeWidth={1.5} variant="duotone" title="Home" /> */
export function DuetIcon({ name, size = 24, strokeWidth = 1.5, variant = 'stroke', color, secondary, title, className, style, ...rest }) {
  const html = useMemo(() => body(name, variant), [name, variant]);
  const s = { ...style };
  if (color) s.color = color;
  if (secondary) s['--duet-secondary'] = secondary;
  return createElement('svg', {
    xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', className: 'duet duet-' + name + (className ? ' ' + className : ''),
    style: s, role: title ? 'img' : undefined, 'aria-label': title, 'aria-hidden': title ? undefined : true,
    dangerouslySetInnerHTML: { __html: (title ? '<title>' + String(title).replace(/</g, '&lt;') + '</title>' : '') + html }, ...rest,
  });
}
export default DuetIcon;
