'use strict';
// 🗣️ Natural voices: turns a line of text into an MP3 with the Kokoro voice server (VOICE_URL), and keeps it,
// so each line is only made once. Any error here makes the browser use its own built-in voice instead.
const crypto = require('node:crypto');
const fsp = require('node:fs/promises');
const path = require('node:path');

const VOICE = 'af_heart';
const SPEED = 0.95;
const TIMEOUT = 8000;
const MAX_TEXT = 200;
const MAX_FILES = 2000; // shortcut: past ~100 MB new lines are spoken but not kept; delete old files if that ever fills up

module.exports = function speech({ HttpError, dir, url }) {
  const making = new Map(); // file → promise, so tapping "say it again" quickly makes it once

  async function make(text, file) {
    let mp3;
    try {
      const r = await fetch(`${url}/v1/audio/speech`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(TIMEOUT),
        body: JSON.stringify({ model: 'kokoro', voice: VOICE, speed: SPEED, input: text, response_format: 'mp3' }),
      });
      if (!r.ok) throw new Error(`status ${r.status}`);
      mp3 = Buffer.from(await r.arrayBuffer());
      if (!mp3.length) throw new Error('no sound came back');
    } catch (e) {
      console.error('voice server:', e.message);
      throw new HttpError(502, 'The voice is not ready');
    }
    try {
      await fsp.mkdir(dir, { recursive: true });
      if ((await fsp.readdir(dir)).length < MAX_FILES) {
        await fsp.writeFile(`${file}.tmp`, mp3);
        await fsp.rename(`${file}.tmp`, file);
      }
    } catch (e) { console.error('keeping a voice line failed:', e.message); }
    return mp3;
  }

  return async function say(res, text) {
    if (!url) throw new HttpError(404, 'No voice server');
    if (!text || text.length > MAX_TEXT) throw new HttpError(400, 'Nothing to say, or too long');
    const file = path.join(dir, `${crypto.createHash('sha256').update(`${VOICE}|${SPEED}|${text}`).digest('hex')}.mp3`);
    let mp3 = await fsp.readFile(file).catch(() => null);
    if (!mp3) {
      if (!making.has(file)) making.set(file, make(text, file).finally(() => making.delete(file)));
      mp3 = await making.get(file);
    }
    res.writeHead(200, { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=604800' });
    res.end(mp3);
  };
};
