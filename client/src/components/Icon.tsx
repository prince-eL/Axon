/**
 * Inline SVG icons: a handful of paths instead of an icon library keeps the bundle small.
 * Icons are decorative (aria-hidden); the text next to them carries the meaning.
 */
const ICON_PATHS = {
  commons: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  school: 'M3 21h18M5 21V10M19 21V10M9 21v-6h6v6M2 10l10-6 10 6z',
  board: 'M5 3h14v18l-7-4-7 4z',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  institution: 'M3 21h18M4 18h16M6 18v-7M10 18v-7M14 18v-7M18 18v-7M2 9l10-6 10 6z',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  plus: 'M12 5v14M5 12h14',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v6M12 7.5v.5',
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
