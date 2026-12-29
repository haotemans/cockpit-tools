const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { mergeCandidate, needsRelease } = require('./prepare.cjs');
const { verifyUpdater } = require('./guard.cjs');

test('only a new, stable upstream release can advance the fork', () => {
  const latest = { tag_name: 'v1.7.10' };
  assert.ok(needsRelease(latest, []));
  assert.ok(needsRelease(latest, [{ tag_name: 'v1.7.9' }, { ...latest, draft: true }]));
  assert.ok(!needsRelease(latest, [latest]));
  assert.ok(!needsRelease(latest, [{ tag_name: 'v1.8.0' }]));
  for (const tag_name of ['main', 'v1.7.11-rc.1', 'v1.7.11\nother=1']) {
    assert.throws(() => needsRelease({ tag_name }, []), /stable/);
  }
  assert.throws(() => needsRelease({ ...latest, prerelease: true }, []), /stable/);
});

test('updater rejects a changed signing key or any upstream fallback', () => {
  const config = require('../../src-tauri/tauri.conf.json').plugins.updater;
  verifyUpdater(config);
  assert.throws(() => verifyUpdater({ ...config, pubkey: 'other' }));
  assert.throws(() => verifyUpdater({ ...config, endpoints: [...config.endpoints, 'https://example.invalid'] }));
});

test('real Git merge preserves custom files, drops retired locales and stops on source conflicts', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cockpit-merge-test-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const write = (file, value) => {
    fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    fs.writeFileSync(path.join(cwd, file), value + '\n');
  };
  function commit(name) {
    git('add', '-A');
    git('commit', '-qm', name);
    return git('rev-parse', 'HEAD');
  }
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'test');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'core.autocrlf', 'false');
  git('config', 'commit.gpgsign', 'false');
  write('src/locales/de.json', 'old');
  write('src/app', 'initial');
  write('README.md', 'original');
  const start = commit('base');
  git('rm', '-q', 'src/locales/de.json');
  write('src/app', 'custom');
  write('README.md', 'fork');
  write('AGENTS.md', 'custom project rules');
  write('HANDOFF.md', 'custom build instructions');
  write('.github/workflows/publish.yml', 'trusted');
  const base = commit('custom');
  git('checkout', '-q', '--detach', start);
  write('src/locales/de.json', 'updated');
  write('README.md', 'new official');
  write('AGENTS.md', 'upstream project rules');
  write('HANDOFF.md', 'other instructions');
  write('.github/workflows/other.yml', 'upstream');
  write('src/fix', 'upstream fix');
  const official = commit('upstream');
  write('src/app', 'conflict');
  const conflict = commit('conflict');
  git('checkout', '-q', 'main');
  const candidate = mergeCandidate(base, official, cwd);
  assert.equal(git('show', candidate + ':src/app'), 'custom');
  assert.equal(git('show', candidate + ':src/fix'), 'upstream fix');
  assert.equal(git('show', candidate + ':README.md'), 'fork');
  assert.equal(git('show', candidate + ':AGENTS.md'), 'custom project rules');
  assert.equal(git('show', candidate + ':HANDOFF.md'), 'custom build instructions');
  assert.equal(git('ls-tree', '-r', '--name-only', candidate, '--', 'src/locales'), '');
  assert.equal(git('ls-tree', '-r', '--name-only', candidate, '--', '.github'), '.github/workflows/publish.yml');
  assert.equal(mergeCandidate(candidate, official, cwd), candidate);
  assert.throws(() => mergeCandidate(base, conflict, cwd), /src\/app/);
  assert.equal(git('rev-parse', 'HEAD'), base);
  assert.equal(git('status', '--porcelain'), '');
});
