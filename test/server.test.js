'use strict';
// Runs the real server on a temporary folder and checks the rules for money, stock, books and the PIN.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const PIN = '4821';
const ROOT = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'play-store-'));
const said = []; // what the pretend voice server was asked to say
const voice = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  const { input } = JSON.parse(body); said.push(input);
  res.writeHead(input === 'broken' ? 500 : 200); res.end(`mp3 of ${input}`);
});
let port; let child; let mom; let dad; let account; let card;

const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
async function call(method, url, body, pin) {
  const r = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers: pin ? { 'x-setup-pin': pin } : {}, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
}
async function ok(...args) {
  const r = await call(...args);
  assert.ok(r.status < 300, `${args[0]} ${args[1]}: ${r.status} ${r.body.error}`);
  return r.body;
}
// Sends the headers, runs between(), then sends the body: a slow tablet, or two at the same moment.
function slow(method, url, body, between, pin = '') {
  const text = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    let got = '';
    const c = net.connect(port, '127.0.0.1', async () => {
      c.write(`${method} ${url} HTTP/1.1\r\nHost: x\r\nx-setup-pin: ${pin}\r\nContent-Length: ${Buffer.byteLength(text)}\r\nConnection: close\r\n\r\n`);
      await new Promise((r) => setTimeout(r, 100));
      await between?.();
      c.write(text);
    });
    c.on('data', (d) => { got += d; });
    c.on('end', () => resolve(Number(got.split(' ')[1])));
    c.on('error', reject);
  });
}
const state = () => ok('GET', '/api/state');
const balance = async () => (await state()).accounts.find((a) => a.id === account.id).balance;
const storeNow = async (id) => (await state()).stores.find((s) => s.id === id);
const itemNow = async (s, name) => (await storeNow(s.id)).items.find((i) => i.name === name);

// A store with 10 counted $1.00 chips.
async function chipStore(taxRate = 0) {
  const s = await ok('POST', '/api/stores', { template: 'blank' }, PIN);
  return ok('PUT', `/api/stores/${s.id}`, { ...s, taxRate, items: [{ name: 'Chips', price: 100, stock: 10 }] }, PIN);
}
const order = (s, qty, extra) => ok('POST', '/api/orders', { storeId: s.id, customer: 'Mom', lines: [{ itemId: s.items[0].id, qty }], ...extra });
const giveBack = async (o, qty) => (await ok('POST', `/api/orders/${o.id}/refund`, { lines: [{ i: 0, qty }] })).refund.amount;

before(async () => {
  await new Promise((r) => voice.listen(0, '127.0.0.1', r));
  port = await freePort();
  child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, DATA_DIR: dir, PORT: port, SETUP_PIN: PIN, PRINTER_HOST: '', VOICE_URL: `http://127.0.0.1:${voice.address().port}` }, stdio: 'inherit' });
  for (let i = 0; ; i++) {
    try { await state(); break; } catch (e) { if (i > 50) throw e; await new Promise((r) => setTimeout(r, 100)); }
  }
  const s = await state();
  [mom, dad] = s.customers;
  account = await ok('POST', '/api/accounts', { bankId: s.banks[0].id, customerId: mom.id, opening: 10000 });
  card = (await ok('POST', `/api/accounts/${account.id}/cards`, {})).cards[0];
});
after(() => { child.kill(); voice.closeAllConnections(); voice.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('return some, then cancel: money and stock come back once', async () => {
  const s = await chipStore();
  const start = await balance();
  const o = await order(s, 4);
  await ok('PATCH', `/api/orders/${o.id}`, { pay: { cardId: card.id } });
  assert.equal(await giveBack(o, 3), 300);
  await ok('DELETE', `/api/orders/${o.id}`);
  assert.equal(await balance(), start);
  assert.equal((await itemNow(s, 'Chips')).stock, 10);
});

test('returning one by one gives back every cent', async () => {
  const s = await chipStore(8.25);
  const o = await order(s, 3);
  await ok('PATCH', `/api/orders/${o.id}`, { pay: { tendered: o.total } });
  assert.equal(await giveBack(o, 1) + await giveBack(o, 1) + await giveBack(o, 1), o.total);
  assert.equal((await call('POST', `/api/orders/${o.id}/refund`, { lines: [{ i: 0, qty: 1 }] })).status, 400);
});

test('a return after a coupon gives back what was really paid', async () => {
  const s = await chipStore();
  const [coupon] = await ok('POST', '/api/coupons', { kind: 'percent', value: 50, count: 1 });
  const o = await order(s, 2, { couponId: coupon.id });
  await ok('PATCH', `/api/orders/${o.id}`, { pay: { tendered: o.total } });
  assert.equal(await giveBack(o, 1), 50);
});

test('saving a store in Setup keeps what kids did meanwhile', async () => {
  const s = await chipStore();
  const kid = await ok('POST', `/api/stores/${s.id}/items`, { name: 'Old rock', price: 100 });
  const open = await storeNow(s.id);
  const draft = { ...structuredClone(open), base: open.items, name: 'New name' };
  draft.items[0].price = 250;
  await ok('POST', `/api/stores/${s.id}/items`, { name: 'New rock', price: 100 });
  await ok('DELETE', `/api/stores/${s.id}/items/${kid.id}`);
  await order(s, 2);
  await ok('PUT', `/api/stores/${s.id}`, draft, PIN);
  const now = await storeNow(s.id);
  assert.equal(now.name, 'New name');
  assert.deepEqual(now.items.map((i) => [i.name, i.price, i.stock]), [['Chips', 250, 8], ['New rock', 100, null]]);
  assert.ok(now.items.every((i) => now.categories.some((c) => c.id === i.categoryId)));
});

test('the grown-up can still set the stock and remove items', async () => {
  const s = await chipStore();
  await ok('POST', `/api/stores/${s.id}/items`, { name: 'Rock', price: 100 });
  const open = await storeNow(s.id);
  const items = [{ ...open.items.find((i) => i.name === 'Chips'), stock: 50 }];
  await order(s, 2);
  await ok('PUT', `/api/stores/${s.id}`, { ...open, base: open.items, items }, PIN);
  assert.deepEqual((await storeNow(s.id)).items.map((i) => [i.name, i.stock]), [['Chips', 50]]);
});

test('an item sent slowly while Setup saves is not lost', async () => {
  const s = await chipStore();
  const code = await slow('POST', `/api/stores/${s.id}/items`, { name: 'Slow rock', price: 100 }, () => ok('PUT', `/api/stores/${s.id}`, { ...s, base: s.items }, PIN));
  assert.equal(code, 201);
  assert.ok(await itemNow(s, 'Slow rock'));
});

test('a check pays once, even from two tablets', async () => {
  const start = await balance();
  const check = await ok('POST', '/api/checks', { fromAccountId: account.id, toCustomerId: dad.id, amount: 6000, signature: 'data:image/png;base64,AAAA' });
  const codes = await Promise.all([slow('POST', `/api/checks/${check.id}/cash`, {}), slow('POST', `/api/checks/${check.id}/cash`, {})]);
  assert.deepEqual(codes.sort(), [200, 400]);
  assert.equal(await balance(), start - 6000);
});

test('a vault prize pays once, even from two tablets', async () => {
  const start = await balance();
  const v = await ok('POST', '/api/spy/vaults', { combo: '123', prize: { kind: 'bank', amount: 500 } }, PIN);
  await ok('POST', `/api/spy/vaults/${v.id}/try`, { combo: '123' });
  const claim = () => slow('POST', `/api/spy/vaults/${v.id}/claim`, { accountId: account.id });
  assert.deepEqual((await Promise.all([claim(), claim()])).sort(), [200, 400]);
  assert.equal(await balance(), start + 500);
});

test('library: books can be removed, settings stick, old ISBNs scan', async () => {
  const book = await ok('POST', '/api/library/books', { title: 'Hungry', isbn: '0-399-22690-7' });
  assert.equal((await ok('GET', '/api/codes?c=9780399226908')).kind, 'book');
  await ok('DELETE', `/api/library/books/${book.id}`);
  assert.equal((await state()).library.books.length, 0);
  await slow('PUT', '/api/library/settings', { loanDays: 14 }, state, PIN);
  assert.equal((await state()).library.settings.loanDays, 14);
});

test('editing a mission: a fixed typo keeps your place, a removed clue starts you over', async () => {
  const m = await ok('POST', '/api/spy/missions', { name: 'M', clues: [{ text: 'a' }, { text: 'b' }, { text: 'c' }] }, PIN);
  const url = `/api/spy/missions/${m.id}`;
  await ok('POST', `${url}/scan`, { clueId: m.clues[0].id });
  await ok('PUT', url, { ...m, clues: [{ ...m.clues[0], text: 'A' }, ...m.clues.slice(1)] }, PIN);
  assert.equal((await ok('GET', `${url}/run`)).run.found[0].text, 'A');
  await ok('PUT', url, { ...m, clues: m.clues.slice(1) }, PIN);
  assert.equal((await ok('GET', `${url}/run`)).run, null);
  await ok('POST', `${url}/scan`, { clueId: m.clues[1].id });
});

test('the Wi-Fi password needs the PIN', async () => {
  const q = await ok('POST', '/api/qr', { kind: 'wifi', text: 'WIFI:T:WPA;S:x;P:hunter2;;' }, PIN);
  assert.ok(!JSON.stringify(await state()).includes('hunter2'));
  assert.equal((await call('GET', `/api/qr/${q.id}`)).status, 401);
  assert.match((await ok('GET', `/api/qr/${q.id}`, undefined, PIN)).text, /hunter2/);
});

test('an unreadable db.json that cannot be copied stops the server and is left alone', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'play-store-'));
  fs.mkdirSync(path.join(d, 'db.json')); // a folder: reading and copying both fail, also for root
  const p = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, DATA_DIR: d, PORT: await freePort() }, stdio: 'ignore' });
  const timer = setTimeout(() => p.kill(), 5000);
  const code = await new Promise((r) => p.on('exit', r));
  clearTimeout(timer);
  assert.equal(code, 1);
  assert.deepEqual(fs.readdirSync(d).sort(), ['db.json', 'photos']);
  fs.rmSync(d, { recursive: true });
});

test('a spoken line is made once, then kept; a broken voice server is an error the tablet can see', async () => {
  const say = (t) => fetch(`http://127.0.0.1:${port}/api/speech?t=${encodeURIComponent(t)}`);
  const both = await Promise.all([say('Hello!'), say('Hello!')]);
  for (const r of [...both, await say('Hello!')]) {
    assert.equal(r.headers.get('content-type'), 'audio/mpeg');
    assert.equal(await r.text(), 'mp3 of Hello!');
  }
  assert.deepEqual(said, ['Hello!']);
  assert.equal((await say('broken')).status, 502);
  assert.equal((await say('')).status, 400);
  assert.equal((await say('a'.repeat(201))).status, 400);
});

// Last: it locks the PIN for 30 seconds.
test('5 wrong PINs lock the PIN, but kids can keep playing', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await call('PUT', '/api/hub', {}, '0000')).status, 401);
  assert.equal((await call('PUT', '/api/hub', {}, PIN)).status, 429);
  assert.equal((await call('POST', '/api/pin', { pin: PIN })).status, 429);
  await ok('POST', '/api/customers', { name: 'Kid' });
});
