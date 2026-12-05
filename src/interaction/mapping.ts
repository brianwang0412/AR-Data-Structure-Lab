export function contentRect(w: number, h: number, vw: number, vh: number) {
  const scale = Math.min(w / vw, h / vh);
  return {
    x: (w - vw * scale) / 2,
    y: (h - vh * scale) / 2,
    width: vw * scale,
    height: vh * scale,
  };
}
export function landmarkToScreen(
  x: number,
  y: number,
  w: number,
  h: number,
  vw: number,
  vh: number,
) {
  const r = contentRect(w, h, vw, vh);
  return { x: r.x + (1 - x) * r.width, y: r.y + y * r.height };
}
export function screenToNdc(x: number, y: number, w: number, h: number) {
  return { x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 };
}
export function segmentDistance(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
  );
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
