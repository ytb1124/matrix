import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mobileWorldScale } from '../components/matrix-intro/scene/framing.ts';

test('portrait grid fills the width while reserving space for copy on short phones', () => {
  const cameraHeight = 2 * 14 * Math.tan(38 * Math.PI / 360);
  for (const [width, height] of [[320, 504], [390, 780], [430, 868], [759, 960]]) {
    const scale = mobileWorldScale(width, height);
    const projectedWidth = 8 * scale / (cameraHeight * width / height);
    const expectedWidth = Math.min(.86, .44 * height / width);
    assert.ok(Math.abs(projectedWidth - expectedWidth) < .001);
    assert.ok(8 * scale / cameraHeight <= .440001);
    assert.ok(Number.isFinite(scale) && scale > 0);
  }
});
