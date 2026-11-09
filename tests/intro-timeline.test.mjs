import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTimeline } from '../components/matrix-intro/timelineStore.ts';

test('scroll uses cached geometry, reverses reveals, gates controls and remeasures after resize', () => {
  const originals = new Map();
  const install = (name, value) => {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  };
  let reads = 0, frame, resize, observer, portrait = false;
  const events = new Map();
  const mark = (at, until, tagName = 'DIV') => ({
    tagName, dataset: { at: String(at), until: String(until) }, attrs: new Set(), inert: false,
    querySelector: () => true,
    toggleAttribute(name, on) { if (on) this.attrs.add(name); else this.attrs.delete(name); },
  });
  const reveal = mark(.2, .7);
  const rail = mark(0, .86, 'NAV');
  const step = mark(.27, .53, 'BUTTON');
  const sections = Array.from({ length: 6 }, (_, i) => ({
    top: i * 1000, style: { setProperty() {} },
    getBoundingClientRect() { reads++; return { top: this.top - window.scrollY }; },
    querySelectorAll: () => i === 2 ? [reveal, rail, step] : [],
  }));
  const root = {
    attrs: new Set(), querySelectorAll: () => sections,
    getBoundingClientRect() { reads++; return { bottom: 6000 - window.scrollY }; },
    setAttribute(name) { this.attrs.add(name); }, removeAttribute(name) { this.attrs.delete(name); },
  };
  try {
    install('window', { scrollY: 0, innerHeight: 800,
      addEventListener(name, fn) { events.set(name, fn); if (name === 'resize') resize = fn; },
      removeEventListener(name) { events.delete(name); }, scrollTo(args) { this.lastScroll = args; },
    });
    install('document', { documentElement: { scrollHeight: 6200 } });
    install('getComputedStyle', () => { reads++; return { getPropertyValue: () => '64px' }; });
    install('requestAnimationFrame', fn => { frame = fn; return 1; });
    install('cancelAnimationFrame', () => { frame = null; });
    install('ResizeObserver', class { constructor(fn) { observer = fn; } observe() {} disconnect() {} });
    install('matchMedia', query => ({ matches: query.includes('orientation: portrait') && portrait }));
    const timeline = createTimeline();
    const detach = timeline.attach(root);
    const scroll = y => { window.scrollY = y; events.get('scroll')(); frame(); };
    const cachedReads = reads;
    scroll(2300 - 64);
    assert.equal(timeline.get(), 2.3);
    assert.ok(reveal.attrs.has('data-on'));
    assert.equal(reveal.inert, false);
    assert.equal(rail.inert, false);
    assert.equal(step.inert, false, 'all rail steps remain operable while its group is active');
    scroll(2750 - 64);
    assert.ok(reveal.attrs.has('data-past'));
    assert.equal(reveal.inert, true);
    scroll(2300 - 64);
    assert.ok(reveal.attrs.has('data-on'), 'scrolling back restores the same reveal');
    assert.ok(!reveal.attrs.has('data-past'));
    assert.equal(reveal.inert, false);
    assert.equal(reads, cachedReads, 'scroll callbacks do not force layout or style reads');
    scroll(2900 - 64);
    assert.equal(rail.inert, true);
    sections[3].top = 3200;
    resize(); frame();
    assert.ok(reads > cachedReads);
    timeline.scrollTo(2, .5);
    assert.deepEqual(window.lastScroll, { top: 2536, behavior: 'smooth' });
    observer(); frame();
    scroll(4000);
    assert.equal(rail.inert, true);
    sections[2].dataset = { mobileFlow: '' };
    portrait = true;
    resize(); frame();
    assert.ok(reveal.attrs.has('data-on'), 'flow copy remains readable past its desktop reveal interval');
    assert.ok(!reveal.attrs.has('data-past'));
    assert.equal(rail.inert, false, 'mobile flow controls stay operable while the document scrolls');
    portrait = false;
    resize(); frame();
    assert.equal(rail.inert, true, 'desktop reveal gating is restored on rotation');
    detach();
    assert.equal(rail.inert, false, 'switching to mobile restores controls hidden by the desktop timeline');
    assert.equal(events.size, 0);
    assert.equal(root.attrs.has('data-enhanced'), false);
  } finally {
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
