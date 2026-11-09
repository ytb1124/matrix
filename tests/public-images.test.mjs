import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { makeImageVariants } from '../build/public-venue-images.ts';
import { imageVariantProps } from '../lib/image-variants.ts';

test('existing large photos become smaller responsive WebP files without upscaling', async () => {
  const original = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#314158' } }).png().toBuffer();
  const variants = await makeImageVariants(original);
  assert.ok(variants.length > 0);
  for (const variant of variants) {
    const metadata = await sharp(variant.data).metadata();
    assert.equal(metadata.format, 'webp'); assert.ok(variant.data.length < original.length);
    assert.ok(variant.width <= 1920); assert.ok(Math.abs(variant.width / variant.height - 1.5) < 0.01);
  }
  const small = await sharp({ create: { width: 80, height: 60, channels: 3, background: '#314158' } }).png().toBuffer();
  const smallVariants = await makeImageVariants(small);
  assert.ok(smallVariants.every((variant) => variant.width <= 80));
  assert.equal(new Set(smallVariants.map((variant) => variant.width)).size, smallVariants.length);
});

test('responsive props use actual widths and preserve new/unavailable original URLs', () => {
  const manifest = { 'https://photos.test/one.jpg': [{ src: '/small.webp', width: 320, height: 200 }, { src: '/large.webp', width: 640, height: 400 }] };
  const image = imageVariantProps('https://photos.test/one.jpg', '320px', manifest);
  assert.equal(image.srcSet, '/small.webp 320w, /large.webp 640w'); assert.equal(image.sizes, '320px');
  assert.deepEqual(imageVariantProps('https://photos.test/new.jpg', '320px', manifest), { src: 'https://photos.test/new.jpg' });
});
