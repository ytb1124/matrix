import assert from 'node:assert/strict';
import { test } from 'node:test';
import { observeAdminActivity, loadAdminActivity } from '../lib/admin-activity.ts';
const settle = async () => { await Promise.resolve(); await Promise.resolve(); };
function fixture() {
  const target = new EventTarget(); const timers = new Map(); let visible = true; let time = 0; let id = 0; let calls = 0;
  const stop = observeAdminActivity(async () => { calls++; }, {
    target, visible: () => visible, now: () => time,
    later: (callback, delay) => { const key = ++id; timers.set(key, { callback, at: time + delay }); return key; },
    cancel: key => timers.delete(key),
  });
  return { stop, get calls() { return calls; }, event(name) { target.dispatchEvent(new Event(name)); },
    hide() { visible = false; target.dispatchEvent(new Event('visibilitychange')); },
    show() { visible = true; target.dispatchEvent(new Event('visibilitychange')); },
    async advance(ms) { time += ms; for (const [key, timer] of [...timers]) if (timer.at <= time) { timers.delete(key); timer.callback(); } await settle(); },
  };
}
test('records access once; an idle open page never produces recurring activity', async () => {
  const f = fixture(); await settle(); assert.equal(f.calls, 1);
  await f.advance(600_000); assert.equal(f.calls, 1); f.stop();
});
test('interaction is throttled and returning to a visible page records activity', async () => {
  const f = fixture(); await settle();
  for(let i = 0; i < 20; i++) f.event('keydown');
  await f.advance(59_999); assert.equal(f.calls, 1);
  await f.advance(1); assert.equal(f.calls, 2);
  f.event('scroll'); f.hide(); await f.advance(120_000); assert.equal(f.calls, 2);
  f.show(); await settle(); assert.equal(f.calls, 3);
  f.event('pointerdown'); f.stop(); await f.advance(120_000); f.event('focus'); await settle(); assert.equal(f.calls, 3);
});
test('activity RPC failures remain unavailable and never become fabricated timestamps', async () => {
  await assert.rejects(() => loadAdminActivity({ rpc: async name => { assert.equal(name, 'list_admin_activity'); return { data: null, error: new Error('denied') }; } }), /denied/);
});
