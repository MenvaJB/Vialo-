// Azulejo tile generator. Each unit gets a fixed motif; the glaze fills from the bottom as lessons get done.
import { svg } from './util.js';

export const LEVELS = {
  A1: { c: '#E3961A', ink: '#7A4A00', ac: '#2442C8', name: 'Beginner', es: 'Principiante' },
  A2: { c: '#D9552D', ink: '#8C2C10', ac: '#F6D27A', name: 'Basis', es: 'Básico' },
  B1: { c: '#2442C8', ink: '#1A2F8F', ac: '#F0AE2E', name: 'Op weg', es: 'Intermedio' },
  B2: { c: '#178A80', ink: '#0D5A53', ac: '#F6D27A', name: 'Zelfstandig', es: 'Avanzado' },
  C1: { c: '#7D3F78', ink: '#4E2149', ac: '#F0AE2E', name: 'Vloeiend', es: 'Experto' },
};

// Motifs on a 100×100 grid. F = line colour, A = accent colour.
const M = [
  (F, A) => `<path d="M50 12 L60 40 L88 50 L60 60 L50 88 L40 60 L12 50 L40 40 Z" fill="none" stroke="${F}" stroke-width="4.5" stroke-linejoin="round"/>
    <circle cx="50" cy="50" r="8" fill="${A}"/>
    <path d="M0 18 A18 18 0 0 0 18 0 M82 0 A18 18 0 0 0 100 18 M100 82 A18 18 0 0 0 82 100 M18 100 A18 18 0 0 0 0 82" fill="none" stroke="${F}" stroke-width="4.5"/>`,
  (F, A) => `<g fill="none" stroke="${F}" stroke-width="4.5"><circle cx="50" cy="32" r="18"/><circle cx="50" cy="68" r="18"/><circle cx="32" cy="50" r="18"/><circle cx="68" cy="50" r="18"/></g>
    <path d="M50 40 L60 50 L50 60 L40 50 Z" fill="${A}"/>
    <g fill="${F}"><circle cx="6" cy="6" r="5"/><circle cx="94" cy="6" r="5"/><circle cx="6" cy="94" r="5"/><circle cx="94" cy="94" r="5"/></g>`,
  (F, A) => `<path d="M50 6 L94 50 L50 94 L6 50 Z" fill="none" stroke="${F}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M50 26 L74 50 L50 74 L26 50 Z" fill="none" stroke="${F}" stroke-width="4.5" stroke-linejoin="round"/>
    <rect x="43" y="43" width="14" height="14" rx="3" transform="rotate(45 50 50)" fill="${A}"/>
    <g fill="${F}"><circle cx="16" cy="16" r="4"/><circle cx="84" cy="16" r="4"/><circle cx="16" cy="84" r="4"/><circle cx="84" cy="84" r="4"/></g>`,
  (F, A) => `<g fill="none" stroke="${F}" stroke-width="4.5">${[0, 60, 120].map(r => `<ellipse cx="50" cy="50" rx="11" ry="34" transform="rotate(${r} 50 50)"/>`).join('')}</g>
    <circle cx="50" cy="50" r="9" fill="${A}"/>
    <g fill="none" stroke="${F}" stroke-width="4.5"><path d="M0 12 Q12 12 12 0M88 0 Q88 12 100 12M100 88 Q88 88 88 100M12 100 Q12 88 0 88"/></g>`,
  (F, A) => `<g fill="none" stroke="${F}" stroke-width="4.5"><path d="M0 34 A34 34 0 0 0 34 0"/><path d="M0 56 A56 56 0 0 0 56 0"/><path d="M100 66 A34 34 0 0 0 66 100"/><path d="M100 44 A56 56 0 0 0 44 100"/></g>
    <circle cx="80" cy="20" r="11" fill="${A}"/><circle cx="20" cy="80" r="11" fill="${A}"/>`,
  (F, A) => `<path d="M40 8h20v32h32v20H60v32H40V60H8V40h32z" fill="none" stroke="${F}" stroke-width="4.5" stroke-linejoin="round"/>
    <circle cx="50" cy="50" r="7" fill="${A}"/>
    <g fill="none" stroke="${F}" stroke-width="4.5"><circle cx="18" cy="18" r="8"/><circle cx="82" cy="18" r="8"/><circle cx="18" cy="82" r="8"/><circle cx="82" cy="82" r="8"/></g>`,
  (F, A) => `<g fill="none" stroke="${F}" stroke-width="4.5"><circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="22"/></g>
    <g fill="${A}">${[0, 90, 180, 270].map(r => `<path d="M50 12 Q58 20 50 28 Q42 20 50 12z" transform="rotate(${r} 50 50)"/>`).join('')}</g>
    <circle cx="50" cy="50" r="6" fill="${F}"/>`,
  (F, A) => `<g fill="none" stroke="${F}" stroke-width="4.5" stroke-linejoin="round"><rect x="22" y="22" width="56" height="56"/><rect x="22" y="22" width="56" height="56" transform="rotate(45 50 50)"/></g>
    <circle cx="50" cy="50" r="12" fill="${A}"/>
    <g fill="${F}"><path d="M0 0h12L0 12z"/><path d="M100 0v12L88 0z"/><path d="M100 100H88l12-12z"/><path d="M0 100V88l12 12z"/></g>`,
];

let uid = 0;
// fill: 0..1 painted fraction. state: 'locked' | 'open'
export function tileSVG(index, lvl, fill = 0, opts = {}) {
  const L = LEVELS[lvl] || LEVELS.A1;
  const m = M[index % M.length];
  const id = 'tc' + (++uid);
  const y = 100 - Math.round(fill * 100);
  const base = opts.locked
    ? `<g style="opacity:.9">${m('var(--line2)', 'var(--line)')}</g>`
    : `<rect width="100" height="100" fill="var(--card)"/>${m('var(--line2)', 'var(--line)')}`;
  const paint = fill > 0
    ? `<defs><clipPath id="${id}"><rect x="0" y="${y}" width="100" height="${100 - y}"/></clipPath></defs>
       <g clip-path="url(#${id})"><rect width="100" height="100" fill="${L.c}"/>${m('#FFFCF6', L.ac)}
       ${fill < 1 ? `<rect x="0" y="${y}" width="100" height="2.5" fill="#FFFCF6" opacity=".55"/>` : ''}</g>`
    : '';
  return svg(`<svg class="pat" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${base}${paint}</svg>`);
}

// Full-colour decorative pattern (hero/game backgrounds).
export function patternSVG(index, line = '#FFFCF6', accent = '#FFFCF6') {
  return svg(`<svg viewBox="0 0 100 100" aria-hidden="true">${M[index % M.length](line, accent)}</svg>`);
}
