/** Identical continuous fade on departure and return, including overscroll. */
export function homeChromeOpacity(scrollY: number, fadeDistance = 112) {
  // Start with the first movement instead of holding a solid band for 32px.
  const progress = Math.max(0, Math.min(1, scrollY / Math.max(1, fadeDistance)));
  // Zero slope and acceleration at both ends avoid a visible final cutoff.
  const eased = progress ** 3 * (progress * (6 * progress - 15) + 10);
  return { top: 1 - eased, bottom: 0 };
}
