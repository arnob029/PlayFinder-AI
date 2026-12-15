#!/usr/bin/env node
// Maintains supabase/migrations.sha256, the byte-exact checksum manifest for every migration file.
//   node tools/migrations/manifest.mjs --check   verify the manifest against the files (default)
//   node tools/migrations/manifest.mjs --write   append entries for new migration files; never changes an existing entry
//   node tools/migrations/manifest.mjs --write --rehash 023   re-pin one migration that has not been applied anywhere yet
// Released migrations must never change, so rewriting a pinned entry needs an explicit --rehash for that version.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(import.meta.dirname, '../..');
const directory = path.join(root, 'supabase/migrations');
const manifestPath = path.join(root, 'supabase/migrations.sha256');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function migrationFiles() {
  const names = readdirSync(directory).filter((name) => name.endsWith('.sql')).sort();
  for (const [index, name] of names.entries()) {
    const expected = String(index + 1).padStart(3, '0');
    if (!name.startsWith(`${expected}_`)) {
      throw new Error(`Migration numbering must be contiguous from 001; expected ${expected}_*.sql at position ${index + 1} but found ${name}.`);
    }
  }
  return names;
}

export function readManifest() {
  if (!existsSync(manifestPath)) return [];
  return readFileSync(manifestPath, 'utf8').trimEnd().split('\n').filter(Boolean).map((line) => {
    const match = /^([0-9a-f]{64}) {2}(\S+\.sql)$/.exec(line);
    if (!match) throw new Error(`Malformed manifest line: ${line}`);
    return { hash: match[1], name: match[2] };
  });
}

export function verifyManifest() {
  const names = migrationFiles();
  const rows = readManifest();
  const problems = [];
  if (rows.length !== names.length) problems.push(`Manifest lists ${rows.length} migrations but ${names.length} files exist.`);
  for (const [index, name] of names.entries()) {
    const row = rows[index];
    if (!row || row.name !== name) { problems.push(`Manifest entry ${index + 1} should be ${name}, found ${row?.name ?? 'nothing'}.`); continue; }
    if (sha256(readFileSync(path.join(directory, name))) !== row.hash) problems.push(`Checksum mismatch: ${name} changed after it was pinned.`);
  }
  return { names, problems };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] ?? '--check';
  if (mode === '--write') {
    const names = migrationFiles();
    const existing = readManifest();
    const rehash = process.argv.includes('--rehash') ? process.argv[process.argv.indexOf('--rehash') + 1] : null;
    const lines = [];
    for (const [index, name] of names.entries()) {
      const hash = sha256(readFileSync(path.join(directory, name)));
      if (existing[index] && (existing[index].name !== name || existing[index].hash !== hash) && name.slice(0, 3) !== rehash) {
        console.error(`Refusing to change pinned entry ${existing[index].name}; a released migration must not be edited. Add a new forward migration instead, or pass --rehash ${name.slice(0, 3)} if it has not been applied anywhere.`);
        process.exit(1);
      }
      lines.push(`${hash}  ${name}`);
    }
    writeFileSync(manifestPath, `${lines.join('\n')}\n`);
    console.log(`Manifest covers ${lines.length} migrations (${lines.length - existing.length} added).`);
  } else if (mode === '--check') {
    const { names, problems } = verifyManifest();
    if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
    console.log(`PASS: ${names.length} migrations are contiguous and match supabase/migrations.sha256.`);
  } else {
    console.error('Use --check or --write.');
    process.exit(2);
  }
}
