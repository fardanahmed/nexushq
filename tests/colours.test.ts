import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The automatic check in the browser skips text on a gradient, and the spots are gradients.
test('small text can be read on the ground and on every spot', () => {
  const css = readFileSync('src/styles/global.css', 'utf8');
  const light = (name: string) => {
    const hex = new RegExp(`--${name}: #([0-9a-f]{6});`).exec(css)![1]!;
    return [0.2126, 0.7152, 0.0722].reduce((sum, part, i) => {
      const c = parseInt(hex.slice(i * 2, i * 2 + 2), 16) / 255;
      return (
        sum + part * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
  };
  for (const text of ['ink', 'body', 'blue-deep'])
    for (const ground of ['ground', 'spot-sky', 'spot-sun', 'spot-mint']) {
      const contrast = (light(ground) + 0.05) / (light(text) + 0.05);
      assert.ok(
        contrast >= 4.5,
        `${text} on ${ground}: ${contrast.toFixed(2)}`
      );
    }
});
