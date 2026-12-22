// Line icons for skill headings, picked from words in the heading so renamed or new groups still get one.
const PATHS = {
  printer: '<path d="M12 2v7"/><path d="M9.5 6.5 12 9l2.5-2.5"/><path d="M7 13h10M5 17h14M3 21h18"/>',
  melt: '<path d="M2 8h5M17 8h5"/><path d="M7 8c0 7 2 11 5 11s5-4 5-11"/><path d="M9.5 10c1.5-1.6 3.5 1.6 5 0M10.3 14c1-1.2 2.4 1.2 3.4 0"/><path d="M12 2v4"/>',
  phase: '<path d="M3 3v18h18"/><path d="M4 6c5 1 7 5 8 9 1-4 4-8 9-9"/><path d="M6 15h13"/>',
  microscope: '<path d="M6 21h13M9 17h5"/><path d="M9 3h4v9H9z"/><path d="M13 6a7 7 0 0 1 2 15"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7z"/><path d="m3 7 9 5 9-5M12 12v10"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2.2.8 3.5 2.7 3.5 5.5"/>',
  star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z"/>',
};
const RULES = [
  [/calphad|phase-field|thermodynamic/i, 'phase'],
  [/cfd|melt|simulation/i, 'melt'],
  [/additive|powder bed|print/i, 'printer'],
  [/characteri|microscop/i, 'microscope'],
  [/program|data|software/i, 'code'],
  [/\bcad\b|design/i, 'cube'],
  [/professional|mentor|leader|teach/i, 'people'],
];
export const iconName = (title) => (RULES.find(([re]) => re.test(String(title ?? ''))) || [0, 'star'])[1];
export const icon = (title) => `<span class="icon-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PATHS[iconName(title)]}</svg></span>`;
