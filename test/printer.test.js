'use strict';
// A pretend printer on this computer: when does a failed connection get a second try?
const { test } = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { talk } = require('../server/printer.js');

const READY = [0x12, 0x12, 0x12]; const NO_PAPER = [0x12, 0x12, 0x72];
const JOB = Buffer.from('one slip');

// Drops the first `drops` connections, then answers with `status`. Counts connections and slips.
async function withPrinter({ drops = 0, status = READY, dropJob = false }, fn) {
  const seen = { connections: 0, slips: 0 };
  const server = net.createServer((c) => {
    c.on('error', () => {});
    if (++seen.connections <= drops) { c.resetAndDestroy(); return; }
    c.once('data', () => {
      c.write(Buffer.from(status));
      c.on('data', (d) => { if (d.includes(JOB)) { seen.slips++; if (dropJob) c.resetAndDestroy(); } });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try { await fn((job) => talk('127.0.0.1', server.address().port, job, { timeout: 500, wait: 10 }), seen); }
  finally { await new Promise((r) => server.close(r)); }
}

test('one dropped connection is tried again, and the slip prints once', () => withPrinter({ drops: 1 }, async (send, seen) => {
  assert.equal((await send(JOB)).paper, 'ok');
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(seen, { connections: 2, slips: 1 });
}));
test('two dropped connections in a row are a real failure', () => withPrinter({ drops: 9 }, async (send, seen) => {
  await assert.rejects(send(null));
  assert.equal(seen.connections, 2);
}));
test('no paper is not tried again', () => withPrinter({ status: NO_PAPER }, async (send, seen) => {
  await assert.rejects(send(JOB), /out of paper/);
  assert.equal(seen.connections, 1);
}));
test('a slip already on its way is never sent twice', () => withPrinter({ dropJob: true }, async (send, seen) => {
  await send(JOB).catch(() => {});
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(seen, { connections: 1, slips: 1 });
}));
