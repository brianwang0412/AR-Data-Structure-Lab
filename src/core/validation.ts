import type { Position } from './types';
export function validPosition(p: unknown): p is Position {
  if (!p || typeof p !== 'object') return false;
  const v = p as Position;
  return [v.x, v.y, v.z].every(
    (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 10000,
  );
}
export function validId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    /^[A-Za-z0-9_-]{1,100}$/.test(id) &&
    !['__proto__', 'prototype', 'constructor'].includes(id)
  );
}
export function validText(text: unknown): text is string {
  return typeof text === 'string' && text.length <= 2048;
}
