#!/usr/bin/env node
// Encrypts the founders' plan with the founders' password. Only the encrypted copy is published;
// the readable file stays on this computer (.gitignore leaves it out). founders.html asks for the
// password and decrypts in the browser.
//
//   data/founders.json  ->  data/founders.enc.json
//
//   node tools/seal.cjs                  after editing data/founders.json (asks for the password)
//   node tools/seal.cjs --new-password   to change the password (asks for the new one twice)
//   node tools/seal.cjs --unseal         to rebuild data/founders.json from the published copy
//
// The password can also come from the AAD_FOUNDERS_PASSWORD environment variable.
// AES-256-GCM with a key from PBKDF2-SHA256 (the same method as the purple-planning pages).
// The salt is kept between seals, so browsers already unlocked stay unlocked.
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'data', 'founders.json');
const OUT = path.join(ROOT, 'data', 'founders.enc.json');
const ABOUT = "AAD founders' plan, encrypted with the founders' password (AES-256-GCM, key from PBKDF2-SHA256). Made by tools/seal.cjs from data/founders.json, which is not published.";
const ITER = 600000;
const fresh = process.argv.includes('--new-password');

function ask(q) {
  return new Promise(resolve => {
    const input = process.stdin;
    process.stdout.write(q);
    if (!input.isTTY) {               // piped: read one line
      let s = '';
      input.setEncoding('utf8');
      input.on('data', d => { s += d; if (s.includes('\n')) { input.pause(); resolve(s.split(/\r?\n/)[0]); } });
      input.on('end', () => resolve(s.split(/\r?\n/)[0]));
      return;
    }
    let s = '';
    input.setRawMode(true); input.resume(); input.setEncoding('utf8');
    const on = c => {
      for (const ch of c) {
        if (ch === '\r' || ch === '\n') { input.setRawMode(false); input.pause(); input.removeListener('data', on); process.stdout.write('\n'); return resolve(s); }
        if (ch === '\u0003') { process.stdout.write('\n'); process.exit(130); }
        if (ch === '\u007f' || ch === '\b') s = s.slice(0, -1); else s += ch;
      }
    };
    input.on('data', on);
  });
}
const key = (pw, salt, iter) => crypto.pbkdf2Sync(pw, salt, iter, 32, 'sha256');
function open(box, k) {
  const raw = Buffer.from(box.ct, 'base64'), tag = raw.subarray(raw.length - 16);
  const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(box.iv, 'base64'));
  d.setAuthTag(tag);
  return Buffer.concat([d.update(raw.subarray(0, raw.length - 16)), d.final()]).toString('utf8');
}
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));

(async () => {
  // --unseal: rebuild data/founders.json from the published copy (on a new computer, or if it was lost).
  if (process.argv.includes('--unseal')) {
    if (!fs.existsSync(OUT)) { console.error('data/founders.enc.json is missing.'); process.exit(1); }
    if (fs.existsSync(SRC)) { console.error('data/founders.json already exists. Move it away first if you want to replace it.'); process.exit(1); }
    const box = readJson(OUT), env = process.env.AAD_FOUNDERS_PASSWORD;
    const pw = (env != null ? env : await ask('Password: ')).trim();
    let text;
    try { text = open(box, key(pw, Buffer.from(box.salt, 'base64'), box.iter)); }
    catch (e) { console.error('That is not the password.'); process.exit(1); }
    fs.writeFileSync(SRC, JSON.stringify(JSON.parse(text), null, 2) + '\n');
    console.log('Wrote data/founders.json (kept on this computer only; .gitignore leaves it out).');
    return;
  }
  if (!fs.existsSync(SRC)) { console.error('data/founders.json is not on this computer, so there is nothing to seal. To rebuild it from the published copy: node tools/seal.cjs --unseal'); process.exit(1); }
  let text;
  try { text = JSON.stringify(readJson(SRC)); } catch (e) { console.error(`data/founders.json is not valid JSON: ${e.message}`); process.exit(1); }
  const current = fs.existsSync(OUT) ? readJson(OUT) : null;
  const env = process.env.AAD_FOUNDERS_PASSWORD;
  let pw, salt;
  if (current && !fresh) {
    pw = (env != null ? env : await ask('Password: ')).trim();
    salt = Buffer.from(current.salt, 'base64');
    try { open(current, key(pw, salt, current.iter)); }
    catch (e) { console.error('That is not the current password. To change it, run: node tools/seal.cjs --new-password'); process.exit(1); }
    // Unchanged since the last seal: leave the file alone, so git shows no change.
    if (current.iter === ITER) {
      try { if (open(current, key(pw, salt, ITER)) === text) { console.log('Unchanged: data/founders.enc.json left as it is.'); return; } } catch (e) { /* re-seal below */ }
    }
  } else {
    pw = (env != null ? env : await ask('New password: ')).trim();
    if (env == null && (await ask('Same password again: ')).trim() !== pw) { console.error('The two passwords are different. Nothing changed.'); process.exit(1); }
    if (pw.length < 10) { console.error('Use at least 10 characters. Nothing changed.'); process.exit(1); }
    salt = crypto.randomBytes(16);
  }
  const k = key(pw, salt, ITER), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k, iv);
  const ct = Buffer.concat([c.update(text, 'utf8'), c.final(), c.getAuthTag()]);
  const box = { v: 1, about: ABOUT, iter: ITER, salt: salt.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') };
  if (open(box, k) !== text) { console.error('Encryption check failed. Nothing changed.'); process.exit(1); }
  fs.writeFileSync(OUT, JSON.stringify(box, null, 1) + '\n');
  console.log(current && !fresh ? 'Sealed data/founders.json into data/founders.enc.json.' : 'Sealed data/founders.json into data/founders.enc.json with the new password. Every browser will ask for it again.');
})();
