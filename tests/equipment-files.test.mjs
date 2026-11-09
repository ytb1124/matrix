import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equipmentFileUrl, serveEquipmentFile } from '../lib/equipment-files.ts';

test('existing and new equipment links use the site path with encoded filenames', () => {
  assert.equal(equipmentFileUrl('venue/한글 장비.pdf'), '/files/venue-equipment/venue/%ED%95%9C%EA%B8%80%20%EC%9E%A5%EB%B9%84.pdf');
  assert.equal(equipmentFileUrl(null, 'https://example.supabase.co/storage/v1/object/public/venue-equipment-files/venue/list.pdf'), '/files/venue-equipment/venue/list.pdf');
  assert.equal(equipmentFileUrl(null, 'https://example.test/legacy.pdf'), 'https://example.test/legacy.pdf');
});

test('PDF byte ranges stream on our domain without forwarding login headers', async () => {
  const response = await serveEquipmentFile(new Request('https://stagematrix.site/files/venue-equipment/venue/list.pdf', { headers: { Range: 'bytes=0-4', Cookie: 'private=value', Authorization: 'Bearer private' } }), ['venue','list.pdf'], 'https://example.supabase.co', async (url, init) => {
    assert.equal(url.href, 'https://example.supabase.co/storage/v1/object/public/venue-equipment-files/venue/list.pdf');
    assert.equal(init.headers.get('range'), 'bytes=0-4');
    assert.equal(init.headers.get('cookie'), null); assert.equal(init.headers.get('authorization'), null);
    assert.equal(init.redirect, 'manual');
    return new Response('%PDF-', { status: 206, headers: { 'Content-Type': 'application/pdf', 'Content-Range': 'bytes 0-4/100', 'Accept-Ranges': 'bytes', ETag: 'test' } });
  });
  assert.equal(response.status, 206); assert.equal(response.headers.get('content-range'), 'bytes 0-4/100');
  assert.match(response.headers.get('content-disposition'), /^inline/); assert.equal(await response.text(), '%PDF-');
});

test('HEAD and conditional PDF requests preserve their semantics', async () => {
  const head = await serveEquipmentFile(new Request('https://stagematrix.site/file', { method: 'HEAD' }), ['venue','list.pdf'], 'https://example.supabase.co', async (_url, init) => {
    assert.equal(init.method, 'HEAD');
    return new Response(null, { headers: { 'Content-Type': 'application/pdf', 'Content-Length': '100' } });
  });
  assert.equal(head.headers.get('content-length'), '100'); assert.equal(await head.text(), '');
  const cached = await serveEquipmentFile(new Request('https://stagematrix.site/file', { headers: { 'If-None-Match': 'old' } }), ['venue','list.pdf'], 'https://example.supabase.co', async (_url, init) => {
    assert.equal(init.headers.get('if-none-match'), 'old'); return new Response(null, { status: 304, headers: { ETag: 'old' } });
  });
  assert.equal(cached.status, 304);
});

test('invalid paths are rejected before fetch and upstream errors stay controlled', async () => {
  for (const path of [['venue','..','file.pdf'], ['venue','bad/part'], ['venue','bad\\part'], ['venue','\u0000'], []]) {
    const response = await serveEquipmentFile(new Request('https://stagematrix.site/file'), path, 'https://example.supabase.co', async () => { throw new Error('must not fetch'); });
    assert.equal(response.status, 404);
  }
  const missing = await serveEquipmentFile(new Request('https://stagematrix.site/file'), ['venue','missing.pdf'], 'https://example.supabase.co', async () => new Response('private upstream details', { status: 404 }));
  assert.equal(missing.status, 404); assert.equal(await missing.text(), 'File not found');
});

test('HTML and SVG uploads cannot run as inline pages on our domain', async () => {
  const response = await serveEquipmentFile(new Request('https://stagematrix.site/file'), ['venue','file.html'], 'https://example.supabase.co', async () => new Response('<script>bad()</script>', { headers: { 'Content-Type': 'text/html' } }));
  assert.match(response.headers.get('content-disposition'), /^attachment/);
  assert.match(response.headers.get('content-security-policy'), /sandbox/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});
