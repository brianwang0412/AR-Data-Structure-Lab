import path from 'node:path';

export const ORIGIN = 'app://lab';
export const AR_URL = `${ORIGIN}/index.html`;
export const CSP = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self' blob:",
  "worker-src 'self' blob:",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export function localPath(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (
      url.protocol !== 'app:' ||
      url.hostname !== 'lab' ||
      url.port ||
      url.username ||
      url.password
    )
      return null;
    const value = decodeURIComponent(url.pathname);
    if (!value.startsWith('/') || /[\\\0]/.test(value) || value.split('/').includes('..'))
      return null;
    return value.slice(1);
  } catch {
    return null;
  }
}
export function isAR(raw: string) {
  try {
    const u = new URL(raw);
    return localPath(raw) === 'index.html' && !u.search && !u.hash;
  } catch {
    return false;
  }
}
export function isMonitor(raw: string) {
  try {
    const u = new URL(raw),
      keys = [...u.searchParams.keys()];
    return (
      localPath(raw) === 'monitor.html' &&
      !u.hash &&
      keys.length === 1 &&
      keys[0] === 'session' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        u.searchParams.get('session') ?? '',
      )
    );
  } catch {
    return false;
  }
}
export function allowedRequest(raw: string) {
  return localPath(raw) !== null || /^blob:app:\/\/lab\/[0-9a-f-]+$/i.test(raw);
}
export function resourcePath(
  root: string,
  raw: string,
  manifest: Readonly<Record<string, string>>,
) {
  const relative = localPath(raw);
  if (!relative || !Object.hasOwn(manifest, relative)) return null;
  const file = path.resolve(root, relative);
  return file.startsWith(path.resolve(root) + path.sep) ? file : null;
}
export function videoOnly(mediaTypes: readonly string[] | undefined) {
  return !!mediaTypes?.length && mediaTypes.every((type) => type === 'video');
}
