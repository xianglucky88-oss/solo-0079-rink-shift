export function segment(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const squared = dx * dx + dy * dy;
  return point => {
    const x = point.x - a.x, y = point.y - a.y;
    if (squared === 0) return { t: 0, offset: Math.hypot(x, y) };
    return { t: (x * dx + y * dy) / squared, offset: Math.abs(dx * y - dy * x) / Math.sqrt(squared) };
  };
}
