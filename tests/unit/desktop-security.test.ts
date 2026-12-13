import { expect, it } from 'vitest';
import {
  AR_URL,
  CSP,
  isAR,
  isMonitor,
  localPath,
  resourcePath,
  allowedRequest,
  videoOnly,
} from '../../desktop/security';
import path from 'node:path';

it('desktop document routes accept only the application origin and exact roles', () => {
  expect(isAR(AR_URL)).toBe(true);
  expect(isAR(`${AR_URL}?debug=true`)).toBe(false);
  const monitor = 'app://lab/monitor.html?session=00000000-0000-4000-8000-000000000000';
  expect(isMonitor(monitor)).toBe(true);
  for (const url of [
    'https://lab/index.html',
    'file:///index.html',
    'app://evil/index.html',
    'app://user:password@lab/index.html',
    'app://lab:99/index.html',
    'app://lab/%00index.html',
    'app://lab/%5csecret',
    'javascript:alert(1)',
  ]) {
    expect(isAR(url)).toBe(false);
    expect(isMonitor(url)).toBe(false);
  }
  expect(isMonitor(monitor + '&extra=1')).toBe(false);
  expect(isMonitor('app://lab/monitor.html?session=not-a-session')).toBe(false);
});
it('desktop resources cannot escape or fetch files outside the web manifest', () => {
  const root = path.resolve('.tools/example-web'),
    manifest = { 'index.html': 'hash', 'assets/main.js': 'hash' };
  expect(resourcePath(root, AR_URL, manifest)).toBe(path.join(root, 'index.html'));
  for (const url of [
    'app://lab/main.cjs',
    'app://lab/../../package.json',
    'app://lab/%252e%252e/private.txt',
    'app://lab/assets%5c..%5csecret',
    'file:///secret',
  ])
    expect(resourcePath(root, url, manifest)).toBeNull();
  expect(localPath('app://lab/assets/main.js')).toBe('assets/main.js');
});
it('desktop network and media permissions default deny external origins and microphones', () => {
  expect(allowedRequest(AR_URL)).toBe(true);
  expect(allowedRequest('blob:app://lab/00000000-0000-4000-8000-000000000000')).toBe(true);
  for (const url of [
    'https://example.com',
    'http://127.0.0.1:1234',
    'blob:https://example.com/id',
    'file:///private',
    'data:text/html,unsafe',
  ])
    expect(allowedRequest(url)).toBe(false);
  expect(videoOnly(['video'])).toBe(true);
  for (const types of [undefined, [], ['audio'], ['video', 'audio'], ['unknown']])
    expect(videoOnly(types)).toBe(false);
  expect(CSP).toContain("default-src 'none'");
  expect(CSP).toContain("frame-src 'none'");
  expect(CSP).not.toContain('https:');
});
