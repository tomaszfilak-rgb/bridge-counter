'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');

const { createQrSvg } = require(path.join(__dirname, '..', 'js', 'qr-render.js'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL ${name}\n  ${err.message}`);
  }
}

test('QR creation tries increasing sizes and returns the generated SVG', () => {
  const calls = { types: [], options: null, data: '' };
  const result = createQrSvg('payload', (type) => {
    calls.types.push(type);
    if (type < 3) throw new Error('too small');
    return {
      addData(data) { calls.data = data; },
      make() {},
      createSvgTag(options) {
        calls.options = options;
        return '<svg>qr</svg>';
      },
    };
  });

  assert.deepEqual(result, { ok: true, svg: '<svg>qr</svg>' });
  assert.deepEqual(calls.types, [0, 1, 2, 3]);
  assert.equal(calls.data, 'payload');
  assert.deepEqual(calls.options, { scalable: true, margin: 2 });
});

test('QR creation reports a missing library separately', () => {
  assert.deepEqual(createQrSvg('payload', null), { ok: false, reason: 'unavailable' });
});

test('QR creation reports text that does not fit any supported size', () => {
  let attempts = 0;
  const result = createQrSvg('payload', () => {
    attempts++;
    throw new Error('too large');
  });

  assert.deepEqual(result, { ok: false, reason: 'too-large' });
  assert.equal(attempts, 41);
});

test('QR creation returns generation errors from the library', () => {
  const result = createQrSvg('payload', () => ({
    addData() {},
    make() {},
    createSvgTag() { throw new Error('svg failed'); },
  }));

  assert.deepEqual(result, { ok: false, reason: 'generation', message: 'svg failed' });
});

if (failed) process.exitCode = 1;
console.log(`\nQR render: ${passed} passed, ${failed} failed`);
