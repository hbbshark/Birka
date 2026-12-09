import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
const source = fs.readFileSync(new URL('../lib/desktop-preview.ts', import.meta.url), 'utf8');
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, URL });
const { shouldShowDesktopPreview, previewScreenPath } = exports;

test('only desktop top-level HTML navigations receive the phone shell', () => {
  const request = { method: 'GET', destination: 'document', path: '/' };
  assert.equal(shouldShowDesktopPreview(request), true);
  assert.equal(shouldShowDesktopPreview({ ...request, path: '/admin?tab=working' }), true);
  for (const change of [
    { method: 'POST' }, { destination: 'iframe' }, { destination: 'empty' },
    { destination: null }, { rsc: true }, { deviceType: 'mobile' }, { deviceType: 'tablet' },
    { path: '/auth/callback' }, { path: '/auth/error' }, { path: '/preview' }, { path: '/preview/' },
  ]) assert.equal(shouldShowDesktopPreview({ ...request, ...change }), false, JSON.stringify(change));
});

test('phone shell keeps local deep links and query parameters', () => {
  for (const path of ['/', '/login', '/admin?tab=working', '/requests?tab=completed&page=2', '/services/pillow?receipt=11111111-1111-4111-8111-111111111111']) assert.equal(previewScreenPath(path), path);
});

test('external, malformed and recursive frame URLs fall back to the app root', () => {
  for (const path of [undefined, null, [], ['/admin'], 'https://other.invalid', '//other.invalid', '/\\other.invalid', '/preview', '/preview/', '/preview///', '/pre%76iew?screen=/preview', '/%invalid']) assert.equal(previewScreenPath(path), '/');
});
