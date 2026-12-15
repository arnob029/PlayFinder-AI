import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const mode = process.argv[2] ?? '--head';
assert.ok(mode === '--head' || mode === '--index', 'Use --head or --index.');
const git = (args, options = {}) => execFileSync('git', args, { maxBuffer: 120 * 1024 * 1024, ...options });

const treeEntries = (mode === '--index'
  ? git(['ls-files', '--stage', '-z']).toString().split('\0').filter(Boolean).map(line => {
      const delimiter = line.indexOf('\t');
      const [, oid, stage] = line.slice(0, delimiter).split(' ');
      assert.equal(stage, '0', 'The index contains an unresolved entry.');
      return [line.slice(delimiter + 1), oid];
    })
  : git(['ls-tree', '-r', '-z', 'HEAD']).toString().split('\0').filter(Boolean).map(line => {
      const delimiter = line.indexOf('\t');
      const [, , oid] = line.slice(0, delimiter).split(' ');
      return [line.slice(delimiter + 1), oid];
    }));

const tree = new Map(treeEntries);
const tracked = name => {
  const oid = tree.get(name);
  assert.ok(oid, `Required file missing: ${name}`);
  return git(['cat-file', 'blob', oid]);
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const migrations = tracked('supabase/migrations.sha256');
const migrationRows = migrations.toString().trimEnd().split('\n');
const migrationFiles = [...tree.keys()].filter(name => /^supabase\/migrations\/[^/]+\.sql$/.test(name)).sort();
// The manifest must cover every migration in the pushed tree, contiguously, byte for byte.
assert.equal(migrationRows.length, migrationFiles.length, 'supabase/migrations.sha256 must list every migration; run node tools/migrations/manifest.mjs --write.');
for (const [index, row] of migrationRows.entries()) {
  const [hash, name] = row.split('  ');
  assert.ok(name.startsWith(`${String(index + 1).padStart(3, '0')}_`), `Migration ${name} is out of sequence.`);
  assert.equal(`supabase/migrations/${name}`, migrationFiles[index], `Manifest entry ${index + 1} does not match the migration files.`);
  assert.equal(sha256(tracked(`supabase/migrations/${name}`)), hash, name);
}
assert.equal(sha256(tracked('services/player_synergy_ai/artifacts/player_synergy_model.joblib')),
  'c31ae66e2462ea657f64ecf3c4c551fc8d334d779a3ac84f59269b3b780f31ff');
for (const name of ['package.json', 'pnpm-lock.yaml', 'vercel.json', 'services/player_synergy_ai/requirements.txt', 'src/proxy.ts']) tracked(name);

const blockedPath = /(?:^|\/)(?:\.env(?!\.example$)[^/]*|\.vercel(?:\/|$)|dist(?:\/|$)|node_modules(?:\/|$)|__pycache__(?:\/|$)|\.venv(?:\/|$))|\.(?:pem|pfx|key)$/i;
for (const name of tree.keys()) assert.ok(!blockedPath.test(name), `Local or sensitive file is tracked: ${name}`);

const candidates = new Map();
for (const line of git(['rev-list', '--objects', 'HEAD']).toString().trimEnd().split('\n')) {
  const [oid, name] = [line.slice(0, 40), line.slice(41)];
  if (name) candidates.set(oid, name);
}
for (const [name, oid] of tree) candidates.set(oid, name);
const stats = git(['cat-file', '--batch-check=%(objectname) %(objecttype) %(objectsize)'], { input: [...candidates.keys()].join('\n') + '\n' });
let largest = 0;
const scanned = [];
for (const line of stats.toString().trimEnd().split('\n')) {
  const [oid, type, length] = line.split(' ');
  if (type !== 'blob') continue;
  const name = candidates.get(oid);
  assert.ok(!blockedPath.test(name), `Local or sensitive file in branch history: ${name}`);
  assert.ok(Number(length) < 50 * 1024 * 1024, `File exceeds the review size limit: ${name}`);
  largest = Math.max(largest, Number(length));
  if (Number(length) <= 2 * 1024 * 1024) scanned.push([oid, name]);
}

const tokenPattern = /(?:sb_secret_[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----)/;
for (const [oid, name] of scanned) {
  const content = git(['cat-file', 'blob', oid]);
  if (content.includes(0)) continue;
  const text = content.toString();
  assert.ok(!tokenPattern.test(text), `Credential-like token in ${name}`);
  for (const match of text.matchAll(/\beyJ[A-Za-z0-9_-]{12,}\.([A-Za-z0-9_-]{12,})\.[A-Za-z0-9_-]{12,}\b/g)) {
    let role;
    try { role = JSON.parse(Buffer.from(match[1], 'base64url').toString()).role; } catch { continue; }
    assert.ok(!['service_role', 'supabase_admin'].includes(role), `Privileged database token in ${name}`);
  }
}

console.log(`PASS: ${tree.size} paths, ${migrationRows.length} pinned migrations, exact trained model, and ${scanned.length} reachable small blobs screened. Largest blob: ${largest} bytes.`);
