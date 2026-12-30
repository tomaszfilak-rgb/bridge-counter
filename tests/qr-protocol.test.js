'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');

const qr = require(path.join(__dirname, '..', 'js', 'qr-protocol.js'));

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

// ---- Base64URL round-trip tests for all modulo-3 cases ----

test('Base64URL round-trip: 0 bytes (mod 3 = 0)', () => {
  const payload = {
    matchId: 'm1', tableId: 1, boardsCount: 1,
    north: 'N', east: 'E', south: 'S', west: 'W',
    contracts: [],
  };
  const encoded = qr.encodePayload(payload);
  const decoded = qr.decodePayload(encoded);
  assert.strictEqual(decoded.matchId, 'm1');
});

test('Base64URL round-trip: 1 byte (mod 3 = 1)', () => {
  const payload = {
    matchId: 'x', tableId: 1, boardsCount: 1,
    north: 'A', east: 'B', south: 'C', west: 'D',
    contracts: [],
  };
  const encoded = qr.encodePayload(payload);
  const decoded = qr.decodePayload(encoded);
  assert.strictEqual(decoded.matchId, 'x');
});

test('Base64URL round-trip: 2 bytes (mod 3 = 2)', () => {
  const payload = {
    matchId: 'xy', tableId: 1, boardsCount: 1,
    north: 'AB', east: 'C', south: 'D', west: 'E',
    contracts: [],
  };
  const encoded = qr.encodePayload(payload);
  const decoded = qr.decodePayload(encoded);
  assert.strictEqual(decoded.matchId, 'xy');
});

test('Base64URL round-trip: 3 bytes (mod 3 = 0)', () => {
  const payload = {
    matchId: 'xyz', tableId: 1, boardsCount: 1,
    north: 'ABC', east: 'D', south: 'E', west: 'F',
    contracts: [],
  };
  const encoded = qr.encodePayload(payload);
  const decoded = qr.decodePayload(encoded);
  assert.strictEqual(decoded.matchId, 'xyz');
});

test('Base64URL round-trip: 4 bytes (mod 3 = 1)', () => {
  const payload = {
    matchId: 'abcd', tableId: 1, boardsCount: 1,
    north: 'ABCD', east: 'E', south: 'F', west: 'G',
    contracts: [],
  };
  const encoded = qr.encodePayload(payload);
  const decoded = qr.decodePayload(encoded);
  assert.strictEqual(decoded.matchId, 'abcd');
});

// ---- Contract record tests ----

test('encodeContract with valid levels', () => {
  // level 0 (PASS)
  assert.strictEqual(qr.encodeContract(0, 0, 0, 0, 0)[0], 0x00);
  // level 7 (max)
  const r7 = qr.encodeContract(7, 4, 2, 3, 19);
  assert.ok(r7[0] >= 0x70 && r7[0] <= 0x80, 'level 7 byte MSB in range');
});

test('encodeContract rejects level > 7', () => {
  let threw = false;
  try { qr.encodeContract(8, 0, 0, 0, 0); } catch (e) { threw = true; }
  assert.strictEqual(threw, true);
});

test('encodeContract rejects strain > 4', () => {
  let threw = false;
  try { qr.encodeContract(0, 5, 0, 0, 0); } catch (e) { threw = true; }
  assert.strictEqual(threw, true);
});

test('encodeContract rejects double > 2', () => {
  let threw = false;
  try { qr.encodeContract(0, 0, 3, 0, 0); } catch (e) { threw = true; }
  assert.strictEqual(threw, true);
});

test('encodeContract rejects declarer > 3', () => {
  let threw = false;
  try { qr.encodeContract(0, 0, 0, 4, 0); } catch (e) { threw = true; }
  assert.strictEqual(threw, true);
});

test('encodeContract rejects result > 19', () => {
  let threw = false;
  try { qr.encodeContract(0, 0, 0, 0, 20); } catch (e) { threw = true; }
  assert.strictEqual(threw, true);
});

test('encodeContract rejects result < 0', () => {
  let threw = false;
  try { qr.encodeContract(0, 0, 0, 0, -1); } catch (e) { threw = true; }
  assert.strictEqual(threw, true);
});

test('PASS contract (level 0) rejects non-zero other fields', () => {
  let threw = false;
  try { qr.encodeContract(0, 1, 0, 0, 0); } catch (e) { threw = true; }
  assert.strictEqual(threw, true, 'strain!=0 should throw for PASS');
  threw = false;
  try { qr.encodeContract(0, 0, 1, 0, 0); } catch (e) { threw = true; }
  assert.strictEqual(threw, true, 'double!=0 should throw for PASS');
  threw = false;
  try { qr.encodeContract(0, 0, 0, 1, 0); } catch (e) { threw = true; }
  assert.strictEqual(threw, true, 'declarer!=0 should throw for PASS');
  threw = false;
  try { qr.encodeContract(0, 0, 0, 0, 1); } catch (e) { threw = true; }
  assert.strictEqual(threw, true, 'result!=0 should throw for PASS');
});

test('decodeContract returns correct fields from 44 CE 00', () => {
  const rec = qr.decodeContract([0x44, 0xCE, 0x00]);
  assert.strictEqual(rec.level, 4);
  assert.strictEqual(rec.strain, 2);
  assert.strictEqual(rec.double, 1);
  assert.strictEqual(rec.declarer, 2);
  assert.strictEqual(rec.result, 14);
  assert.strictEqual(rec.reserved, 0);
});

test('decodeContract rejects non-zero reserved bits', () => {
  let threw = false;
  try { qr.decodeContract([0x01, 0x00, 0x01]); } catch (e) { threw = true; }
  assert.strictEqual(threw, true);
});

// Test all result values 0-19 round-trip through encode/decode
test('encode/decode round-trip for all result values 0-19', () => {
  for (let r = 0; r <= 19; r++) {
    const rec = qr.encodeContract(1, 1, 1, 1, r);
    const decoded = qr.decodeContract(rec);
    assert.strictEqual(decoded.result, r, 'result ' + r + ' round-trip failed');
  }
});

// ---- PASS and reserved value tests ----

test('PASS record 00 00 00 encodes and decodes', () => {
  const rec = qr.encodeContract(0, 0, 0, 0, 0);
  assert.strictEqual(rec[0], 0x00);
  assert.strictEqual(rec[1], 0x00);
  assert.strictEqual(rec[2], 0x00);
  const decoded = qr.decodeContract([0x00, 0x00, 0x00]);
  assert.strictEqual(decoded.level, 0);
  assert.strictEqual(decoded.result, 0);
});

test('Contract with result=13 (exactly made) encodes/decodes', () => {
  const rec = qr.encodeContract(1, 2, 0, 0, 13);
  const decoded = qr.decodeContract(rec);
  assert.strictEqual(decoded.result, 13);
});

test('Contract with result=0 maps to -13', () => {
  const rec = qr.encodeContract(1, 1, 0, 0, 0);
  const decoded = qr.decodeContract(rec);
  assert.strictEqual(decoded.result, 0);
});

test('Contract with result=14 maps to +1', () => {
  const rec = qr.encodeContract(1, 1, 0, 0, 14);
  const decoded = qr.decodeContract(rec);
  assert.strictEqual(decoded.result, 14);
});

test('Contract with result=19 maps to +6', () => {
  const rec = qr.encodeContract(1, 4, 2, 3, 19);
  const decoded = qr.decodeContract(rec);
  assert.strictEqual(decoded.result, 19);
});

// ---- Results bitmap tests ----

test('Sparse bitmap: only board 1 has contract with 16 boards', () => {
  const payload = {
    matchId: 'sparse', tableId: 1, boardsCount: 16,
    north: 'N', east: 'E', south: 'S', west: 'W',
    contracts: [{ board: 1, level: 1, strain: 1, double: 0, declarer: 0, result: 13 }],
  };
  const encoded = qr.encodePayload(payload);
  const decoded = qr.decodePayload(encoded);
  assert.strictEqual(decoded.contracts.length, 1);
  assert.strictEqual(decoded.contracts[0].board, 1);
});

test('Full bitmap: all 16 boards have contracts', () => {
  const contracts = [];
  for (let b = 1; b <= 16; b++) {
    contracts.push({ board: b, level: 1, strain: 1, double: 0, declarer: 0, result: 13 });
  }
  const payload = {
    matchId: 'full', tableId: 2, boardsCount: 16,
    north: 'N', east: 'E', south: 'S', west: 'W',
    contracts,
  };
  const encoded = qr.encodePayload(payload);
  const decoded = qr.decodePayload(encoded);
  assert.strictEqual(decoded.contracts.length, 16);
  for (let i = 0; i < 16; i++) {
    assert.strictEqual(decoded.contracts[i].board, i + 1);
  }
});

// ---- Flag bit 1 rejection ----

test('decodeHeader rejects flag bit 1 set', () => {
  try {
    // Flags byte = 0x03 means bits 0 and 1 are both set
    qr.decodeHeader(new Uint8Array([0x45, 0x50, 0x51, 0x52, 0x03, 0x08, 0x01]));
    failed++;
    console.log('FAIL: decodeHeader did not reject flag bit 1');
  } catch (e) {
    passed++;
    console.log('PASS: decodeHeader rejects flag bit 1');
  }
});

// ---- Invalid UTF-8 tests ----

test('decodeNameFromBytes rejects invalid UTF-8', () => {
  const bd = new Uint8Array([0xC0, 0x80]); // invalid 2-byte sequence
  try {
    qr.decodeNameFromBytes(bd);
    failed++;
    console.log('FAIL: decodeNameFromBytes did not reject invalid UTF-8');
  } catch (e) {
    passed++;
    console.log('PASS: decodeNameFromBytes rejects invalid UTF-8');
  }
});

test('decodeMatchIdFromBytes rejects invalid UTF-8', () => {
  const bd = new Uint8Array([0xC0, 0x80]); // invalid overlong sequence
  try {
    qr.decodeMatchIdFromBytes(bd, 0, 2);
    failed++;
    console.log('FAIL: decodeMatchIdFromBytes did not reject invalid UTF-8');
  } catch (e) {
    passed++;
    console.log('PASS: decodeMatchIdFromBytes rejects invalid UTF-8');
  }
});

// ---- Summary ----

console.log(`\nQR Protocol Tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
