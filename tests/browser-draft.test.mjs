import assert from 'node:assert/strict';
import { test } from 'node:test';
import { draftKey, protectUnsavedDraft, readDraft, writeDraft } from '../lib/browser-draft.ts';
const storage = () => { const values = new Map(); return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }; };

test('an immediate reload restores text, blank edits, lists and photo references', () => {
  const store = storage();
  const key = draftKey('project', 'owner', 'profile', 'one');
  const fallback = { fields: { name: '기존 이름', bio: '', roles: [] }, image: { url: null, path: null } };
  const edited = { fields: { name: '', bio: '작성 중인 소개\n두 번째 줄', roles: ['FOH'] }, image: { url: 'https://example.test/photo.png', path: 'photo.png' } };
  writeDraft(store, key, edited);
  assert.deepEqual(readDraft(store, key, fallback), { value: edited, restored: true });
  store.removeItem(key);
  assert.deepEqual(readDraft(store, key, fallback), { value: fallback, restored: false });
});

test('accounts, projects, forms and records have isolated backups', () => {
  const store = storage();
  const keys = [draftKey('p', 'a', 'venue', '1'), draftKey('p', 'b', 'venue', '1'), draftKey('p', 'a', 'venue', '2'), draftKey('p', 'a', 'profile', '1'), draftKey('other', 'a', 'venue', '1')];
  assert.equal(new Set(keys).size, keys.length);
  writeDraft(store, keys[0], { text: 'private' });
  for (const key of keys.slice(1)) assert.deepEqual(readDraft(store, key, { text: '' }), { value: { text: '' }, restored: false });
});

test('malformed, outdated and incompatible backups fall back to server data', () => {
  const store = storage(); const fallback = { text: 'server', roles: [] };
  for (const raw of ['broken', 'null', JSON.stringify({ version: 0, value: fallback }), JSON.stringify({ version: 1, value: { text: 7, roles: [] } }), JSON.stringify({ version: 1, value: { text: 'x' } })]) {
    store.setItem('key', raw);
    assert.deepEqual(readDraft(store, 'key', fallback), { value: fallback, restored: false });
  }
});

test('storage failures are reported to the hook instead of pretending a backup succeeded', () => {
  assert.throws(() => writeDraft({ setItem() { throw new Error('quota'); } }, 'key', { text: 'draft' }), /quota/);
  assert.throws(() => readDraft({ getItem() { throw new Error('blocked'); } }, 'key', {}), /blocked/);
});

test('unsaved edits protect full navigation until saved, without triggering any navigation', () => {
  const listeners = new Map(); let dirty = false;
  const stop = protectUnsavedDraft({
    addEventListener: (type, handler) => listeners.set(type, handler),
    removeEventListener: (type, handler) => { assert.equal(listeners.get(type), handler); listeners.delete(type); },
  }, () => dirty);
  const unload = () => {
    let prevented = false;
    const event = { returnValue: undefined, preventDefault() { prevented = true; } };
    listeners.get('beforeunload')(event);
    return { prevented, returnValue: event.returnValue };
  };
  assert.deepEqual(unload(), { prevented: false, returnValue: undefined });
  dirty = true;
  assert.deepEqual(unload(), { prevented: true, returnValue: '' });
  dirty = false;
  assert.deepEqual(unload(), { prevented: false, returnValue: undefined });
  stop(); assert.equal(listeners.size, 0);
});
