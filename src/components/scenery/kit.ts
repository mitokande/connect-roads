// What every drawn backdrop shares: colour mixing and a fixed scatter. Kept
// apart from `Scenery` so the pieces drawn into it (`SkyLife`, `Foreground`,
// `TrayTrim`) can use them without importing the scene they are drawn into.

/** Mix two `#rrggbb` colours; `t` = 0 is `a`, 1 is `b`. */
export function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => {
    const x = (pa >> shift) & 255;
    const y = (pb >> shift) & 255;
    return Math.round(x + (y - x) * t);
  };
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}
export const lighter = (c: string, t: number) => mix(c, "#FFFFFF", t);
export const darker = (c: string, t: number) => mix(c, "#000000", t);

/** A fixed scatter in [0, 1): the same backdrop on every render and every device. */
export const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
