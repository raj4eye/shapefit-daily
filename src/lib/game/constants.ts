// ─────────────────────────────────────────────────────────────────────────────
// Visual constants for ShapeFit Daily
// ─────────────────────────────────────────────────────────────────────────────

/** Ordered palette — each seed gets assigned one of these colors */
export const SHAPE_COLORS = [
  '#5FB3B3', // Teal
  '#2E8B57', // Sea Green
  '#7C3AED', // Purple
  '#DC2626', // Red
  '#C78319', // Amber
  '#F97316', // Orange
  '#38BDF8', // Sky Blue
  '#3B9B81', // Sea-green 2
  '#E11D48', // Rose
  '#059669', // Emerald
  '#D97706', // Amber 2
  '#4F46E5', // Indigo
] as const;

/** Convert a hex color to rgba with given opacity */
export function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Difficulty grid sizes
export const DIFFICULTY_CONFIG = {
  easy:   { rows: 5, cols: 6, minSeeds: 5, maxSeeds: 6 },
  medium: { rows: 6, cols: 7, minSeeds: 7, maxSeeds: 8 },
  hard:   { rows: 7, cols: 8, minSeeds: 9, maxSeeds: 11 },
} as const;

export const DHAKA_TIMEZONE = 'Asia/Dhaka';
