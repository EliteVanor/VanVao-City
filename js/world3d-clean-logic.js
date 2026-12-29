// V_134: numbers that come from outside (a friend's message, a save), made safe. One home: the same lines stood in seven files.

/** A number held between lo and hi. Anything else (a text, nothing, NaN) becomes `d`. */
export const num = (v, lo, hi, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

/** A whole number from lo to hi, or null: for a choice, where the nearest one would be another choice. */
export const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/** How often something happened, from a save: a whole number up to a million, or 0 (a text made `+ 1` write 11 for 2). */
export const tally = (v) => Math.floor(num(v, 0, 1e6));

/** Shorter on the line: one or two digits after the point. */
export const r1 = (v) => Math.round(v * 10) / 10;
export const r2 = (v) => Math.round(v * 100) / 100;
