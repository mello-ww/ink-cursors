import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderSvg, spinFrames } from '../lib/render.mjs';

const circle = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="7" fill="#2C2C2A"/></svg>';
const spinning = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><g id="spin"><circle cx="16" cy="6" r="2"/></g></svg>';

test('renderSvg returns the requested size', () => {
  const img = renderSvg(circle, 48);
  assert.equal(img.width, 48);
  assert.equal(img.height, 48);
  assert.equal(img.rgba.length, 48 * 48 * 4);
});

test('renderSvg keeps corners transparent', () => {
  const img = renderSvg(circle, 32);
  assert.equal(img.rgba[3], 0);
  const c = (16 * 32 + 16) * 4;
  assert.equal(img.rgba[c + 3], 255);
});

test('spinFrames applies the rotation', () => {
  const frames = spinFrames(spinning, 24);
  assert.equal(frames.length, 24);
  assert.match(frames[6], /rotate\(90 16 16\)/);
});

test('spinFrames throws without #spin', () => {
  assert.throws(() => spinFrames(circle, 24), /spin/);
});

test('render: premultiplied option returns raw resvg pixels', () => {
  const half = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4" fill="#FF0000" fill-opacity="0.5"/></svg>';
  const [r, g, b, a] = renderSvg(half, 4, { premultiplied: true }).rgba;
  assert.ok(a > 120 && a < 136, `alpha ${a}`);
  assert.ok(Math.abs(r - a) <= 1, `red ${r} should equal alpha ${a}`);
  assert.equal(g + b, 0);
});

test('renderSvg returns straight (non-premultiplied) alpha', () => {
  const half = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4" fill="#FF0000" fill-opacity="0.5"/></svg>';
  const [r, g, b, a] = renderSvg(half, 4).rgba;
  assert.ok(a > 120 && a < 136, `alpha ${a}`);
  assert.ok(r >= 250, `red ${r} should be ~255`);
  assert.equal(g + b, 0);
});
