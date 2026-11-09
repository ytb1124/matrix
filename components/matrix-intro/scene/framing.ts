/** Fit 86% of portrait width, reserving room for copy on short phones. */
export function mobileWorldScale(width: number, height: number) {
  const visibleHeight = 2 * 14 * Math.tan((38 * Math.PI) / 360);
  return visibleHeight * Math.min((width / Math.max(1, height)) * 0.86, 0.44) / 8;
}
