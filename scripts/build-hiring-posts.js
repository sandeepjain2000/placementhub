#!/usr/bin/env node
// Builds data/hiring-posts.json from campus_contacts_corporates.csv.
// Usage: node scripts/build-hiring-posts.js path/to/file.csv [--max-age-days=180]
// The output file is fully replaced on each run; earlier data is not kept.
// Drops: Record Type, Extracted on, Last seen on, Notes (internal columns).
// Drops posts older than --max-age-days (default 180) and exact repeats (same post, company, name, date).
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const csvPath = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(root, 'campus_contacts_corporates.csv'));
const ageArg = args.find((a) => a.startsWith('--max-age-days='));
const maxAgeDays = ageArg ? Number(ageArg.split('=')[1]) : 180;
const outPath = path.join(root, 'data', 'hiring-posts.json');

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  row.push(field);
  if (row.some((v) => v !== '')) rows.push(row);
  return rows;
}

const raw = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
const [header, ...lines] = parseCsv(raw);
const col = (name) => {
  const i = header.indexOf(name);
  if (i === -1) throw new Error('Missing column: ' + name);
  return i;
};
const idx = {
  company: col('Corporate Name'),
  name: col('Name'),
  profileUrl: col('Profile URL'),
  date: col('Post Date'),
  postUrl: col('Post URL'),
  poster: col('Poster / Title'),
  text: col('Text'),
  country: col('Post Country'),
};

const today = new Date();
const cutoff = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - maxAgeDays * 86400000)
  .toISOString().slice(0, 10);

const httpsOnly = (u) => (/^https:\/\//i.test(u || '') ? u.trim() : '');

// Privacy masking: two characters of each email's local part and of each word
// in a person's name are replaced with "**".
const maskEmails = (s) => (s || '').replace(/([A-Za-z0-9._%+-]+)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g, (m, local, domain) => {
  const chars = Array.from(local);
  if (chars.length <= 2) return '**@' + domain;
  const at = Math.max(1, Math.floor((chars.length - 2) / 2));
  chars.splice(at, 2, '**');
  return chars.join('') + '@' + domain;
});
const maskWord = (w) => {
  const chars = Array.from(w);
  if (chars.length < 3) return w;
  const at = chars.length === 3 ? 1 : 2;
  chars.splice(at, Math.min(2, chars.length - at), '**');
  return chars.join('');
};
const maskName = (s) => (s || '').split(/(\s+)/).map((part) => (/\s/.test(part) ? part : maskWord(part))).join('');
const isCompanyPage = (u) => /linkedin\.com\/company\//i.test(u || '');
const seen = new Set();
let droppedOld = 0;
let droppedDup = 0;
let droppedBad = 0;
const posts = [];

for (const r of lines) {
  // Accepts YYYY-MM-DD or DD-MM-YYYY (also with / or .), output is always YYYY-MM-DD.
  let date = (r[idx.date] || '').trim();
  const dmy = date.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) date = dmy[3] + '-' + dmy[2].padStart(2, '0') + '-' + dmy[1].padStart(2, '0');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) { droppedBad++; continue; }
  if (date < cutoff) { droppedOld++; continue; }
  const postUrl = httpsOnly(r[idx.postUrl]);
  const key = [postUrl || (r[idx.text] || '').slice(0, 80), r[idx.company], r[idx.name], date].join('|');
  if (seen.has(key)) { droppedDup++; continue; }
  seen.add(key);
  const name = (r[idx.name] || '').trim();
  const poster = (r[idx.poster] || '').trim();
  const profileUrl = httpsOnly(r[idx.profileUrl]);
  // Company pages are organisations, not people: keep their name and link.
  // Personal profiles: mask the name and drop the profile link.
  const org = isCompanyPage(profileUrl);
  posts.push({
    date,
    company: maskEmails((r[idx.company] || '').trim()),
    name: org ? name : maskName(name),
    profileUrl: org ? profileUrl : '',
    poster: poster && poster !== name ? (org ? poster : maskName(maskEmails(poster))) : '',
    country: (r[idx.country] || '').trim() || 'Unknown',
    text: maskEmails((r[idx.text] || '').replace(/\s+/g, ' ').trim()),
    postUrl,
  });
}

posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.company.localeCompare(b.company)));

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify({ generated: today.toISOString().slice(0, 10), cutoff, posts }));
console.log(`Wrote ${posts.length} posts to ${path.relative(root, outPath)} (cutoff ${cutoff}; dropped ${droppedOld} old, ${droppedDup} duplicate, ${droppedBad} without a valid date)`);
