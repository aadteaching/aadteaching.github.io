#!/usr/bin/env node
// The outreach list on founders.html (Outreach tab): where to post and whom to contact.
// The daily outreach routine (ROUTINES.md) adds to it; you can too.
//
//   node tools/outreach.cjs merge --by daily --note "What this run found" new.json [more.json …]
//   node tools/outreach.cjs merge --by daily --note "Nothing new today."      (no file: only logs the run)
//   node tools/outreach.cjs check                                             (before every commit)
//
// --by is "daily" (the scheduled scan), "weekly" or "research" (a session in a chat; the default).
// Every run is logged in data/outreach-runs.json, including runs that found nothing, and the page
// shows the log, so you can see that the scan really ran.
//
// Input: a JSON array of entries (or {"items": [...]}, or text with a ```json block). The format
// is in OUTREACH-GUIDE.md. An entry already on the list (same id, or same type and name) is
// updated field by field; nothing already filled in is blanked. Events and threads whose date has
// passed are marked "past" (threads 7 days after they were posted).
'use strict';
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'data', 'outreach.json');
const RUNS = path.join(ROOT, 'data', 'outreach-runs.json');
const TYPES = ['Thread to answer', 'Facebook group', 'Reddit', 'WeChat or WhatsApp group', 'Forum', 'Library', 'Community centre', 'Event', 'School council', 'Partner', 'Directory', 'Study spot', 'University group', 'Media'];
const AREAS = ['Online', 'GTA-wide', 'Downtown', 'Central', 'North York', 'Scarborough', 'York Region', 'West', 'Durham', 'Other'];
const SEGMENTS = ['A', 'B', 'grad', 'all'];
const BY = ['daily', 'weekly', 'research'];
const TEXT = ['name', 'type', 'area', 'url', 'why', 'how', 'rules', 'contact', 'contact_source', 'date', 'segment', 'priority', 'phase'];
const DATE = /^\d{4}-\d{2}-\d{2}$/, ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/, URL_RE = /^https?:\/\/\S+$/;

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const addDays = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const pick = (list, v) => list.find(x => x.toLowerCase() === String(v || '').trim().toLowerCase());
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));
/** What counts as a change: everything except the bookkeeping dates. */
const snap = o => JSON.stringify({ ...o, checked: undefined, updated: undefined, updated_by: undefined });

function readInput(file) {
  let text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  const fence = /```json\s*([\s\S]*?)```/.exec(text);
  if (fence) text = fence[1];
  const data = JSON.parse(text);
  return Array.isArray(data) ? data : (data.items || []);
}

function clean(raw) {
  const e = {};
  for (const k of TEXT) {
    const v = raw[k];
    if (v == null || typeof v === 'object') continue;
    const s = String(v).trim();
    if (s) e[k] = s.slice(0, k === 'why' || k === 'how' || k === 'rules' ? 600 : 300);
  }
  if (e.type) e.type = pick(TYPES, e.type) || e.type;
  if (e.area) e.area = pick(AREAS, e.area) || 'Other';
  if (e.segment) e.segment = pick(SEGMENTS, e.segment) || 'all';
  if (e.priority) e.priority = ['A', 'B', 'C'].includes(e.priority.toUpperCase()) ? e.priority.toUpperCase() : 'B';
  if (e.date && !DATE.test(e.date)) delete e.date;
  for (const k of ['url', 'contact_source']) if (e[k] && !URL_RE.test(e[k])) delete e[k];
  if (e.contact && /@/.test(e.contact) && !e.contact_source) delete e.contact; // only addresses with a source page
  return e;
}

function markPast(items, t) {
  for (const i of items) {
    if (!i.date) { delete i.past; continue; }
    const last = i.type === 'Thread to answer' ? addDays(i.date, 7) : i.date;
    if (last < t) i.past = true; else delete i.past;
  }
}

function merge(args) {
  const o = { by: 'research', note: '', files: [] };
  for (let k = 0; k < args.length; k++) {
    const a = args[k];
    if (a === '--by') o.by = String(args[++k] || '');
    else if (a === '--note') o.note = String(args[++k] || '');
    else if (a.startsWith('--')) { console.error(`Unknown flag ${a}`); process.exit(1); }
    else o.files.push(a);
  }
  if (!BY.includes(o.by)) { console.error(`--by must be one of: ${BY.join(', ')}`); process.exit(1); }
  const t = today();
  const original = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '';
  const db = original ? JSON.parse(original.replace(/^﻿/, '')) : { updated: t, items: [] };
  const byId = new Map(db.items.map(i => [i.id, i]));
  const added = [], updated = [];
  for (const file of o.files) {
    for (const raw of readInput(file)) {
      if (!raw || typeof raw !== 'object') continue;
      const e = clean(raw);
      if (!e.name || !e.type || !e.url || !e.why) { console.warn(`  skipped (needs name, type, url and why): ${e.name || JSON.stringify(raw).slice(0, 80)}`); continue; }
      const id = slug(raw.id || `${e.type} ${e.name}`).slice(0, 80).replace(/-+$/, '') || 'entry';
      const existing = byId.get(id) || db.items.find(i => i.type === e.type && slug(i.name) === slug(e.name));
      if (existing) {
        const was = snap(existing);
        Object.assign(existing, e);
        if (snap(existing) !== was) {
          existing.updated = t; existing.updated_by = o.by;
          if (!updated.includes(existing.id)) updated.push(existing.id);
        }
        existing.checked = t;
      } else {
        const rec = { id, added: t, added_by: o.by, checked: t, priority: 'B', segment: 'all', area: 'Online', ...e };
        db.items.push(rec); byId.set(id, rec); added.push(id);
      }
    }
  }
  markPast(db.items, t);
  let text = JSON.stringify(db, null, 2) + '\n';
  if (text !== original) { db.updated = t; text = JSON.stringify(db, null, 2) + '\n'; fs.writeFileSync(FILE, text); }
  const summary = [added.length && `${added.length} new`, updated.length && `${updated.length} updated`].filter(Boolean).join(', ') || 'Nothing new';
  const runs = fs.existsSync(RUNS) ? readJson(RUNS) : { schedule: [], runs: [] };
  runs.runs = [...(runs.runs || []), { at: now(), by: o.by, added, updated, note: o.note.trim().slice(0, 1500) || `${summary}.` }].slice(-400);
  fs.writeFileSync(RUNS, JSON.stringify(runs, null, 2) + '\n');
  console.log(`outreach.json: ${summary.toLowerCase()}; ${db.items.length} in total. Run logged (by ${o.by}).`);
}

function check() {
  const problems = [];
  let db, runs;
  try { db = readJson(FILE); } catch (e) { problems.push(`data/outreach.json: not valid JSON (${e.message})`); }
  if (db) {
    if (!Array.isArray(db.items)) problems.push('data/outreach.json: "items" must be a list');
    const seen = new Set();
    for (const [n, i] of (db.items || []).entries()) {
      const at = `data/outreach.json item #${n} (${i.id || i.name || '?'})`;
      if (!i.id || seen.has(i.id)) problems.push(`${at}: needs a unique id`);
      seen.add(i.id);
      if (!i.name || !i.why) problems.push(`${at}: needs name and why`);
      if (!TYPES.includes(i.type)) problems.push(`${at}: type must be one of ${TYPES.join(', ')}`);
      if (i.area && !AREAS.includes(i.area)) problems.push(`${at}: area must be one of ${AREAS.join(', ')}`);
      if (i.segment && !SEGMENTS.includes(i.segment)) problems.push(`${at}: segment must be one of ${SEGMENTS.join(', ')}`);
      if (i.priority && !['A', 'B', 'C'].includes(i.priority)) problems.push(`${at}: priority must be A, B or C`);
      if (!URL_RE.test(i.url || '')) problems.push(`${at}: url must start with http:// or https://`);
      if (i.contact_source && !URL_RE.test(i.contact_source)) problems.push(`${at}: contact_source must be a link`);
      if (i.contact && /@/.test(i.contact) && !i.contact_source) problems.push(`${at}: an email contact needs contact_source (the page that publishes it)`);
      for (const k of ['date', 'added', 'checked', 'updated']) if (i[k] && !DATE.test(i[k])) problems.push(`${at}: ${k} must be YYYY-MM-DD`);
    }
  }
  try { runs = readJson(RUNS); } catch (e) { problems.push(`data/outreach-runs.json: not valid JSON (${e.message})`); }
  if (runs) {
    if (!Array.isArray(runs.runs)) problems.push('data/outreach-runs.json: "runs" must be a list');
    for (const [n, s] of (runs.schedule || []).entries()) {
      if (!BY.includes(s.by) || !s.label || !Array.isArray(s.days) || !/^\d{2}:\d{2}$/.test(s.time || '') || !s.tz) problems.push(`data/outreach-runs.json: schedule #${n} needs by, label, days (0 = Sunday), time (HH:MM) and tz`);
      if (s.active !== undefined && typeof s.active !== 'boolean') problems.push(`data/outreach-runs.json: schedule #${n}: active must be true or false`);
    }
    for (const [n, r] of (runs.runs || []).entries()) {
      if (!ISO.test(r.at || '')) problems.push(`data/outreach-runs.json run #${n}: "at" must be an ISO time in UTC`);
      if (!BY.includes(r.by)) problems.push(`data/outreach-runs.json run #${n}: "by" must be one of ${BY.join(', ')}`);
    }
  }
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`OK: ${db.items.length} outreach entries, ${runs.runs.length} runs logged.`);
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'merge') merge(rest);
else if (cmd === 'check') check();
else { console.error('Usage: node tools/outreach.cjs merge --by daily --note "…" [new.json]  |  node tools/outreach.cjs check'); process.exit(1); }
