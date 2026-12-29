const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { manifests } = require('./manifests.cjs');

test('MSI and NSIS clients get matching fork URLs and signatures, with a static fallback', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cockpit-manifests-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const dir = path.join(tmp, 'packages');
  fs.mkdirSync(dir);
  const notes = path.join(tmp, 'notes.md');
  fs.writeFileSync(notes, '定制版');
  const base = 'Cockpit.Tools_1.7.2_x64';
  for (const ext of ['_en-US.msi', '-setup.exe', '-portable.zip']) {
    fs.writeFileSync(path.join(dir, base + ext), 'fixture');
    fs.writeFileSync(path.join(dir, base + ext + '.sig'), 'fixture' + ext);
  }
  fs.writeFileSync(path.join(dir, 'unexpected'), 'fixture');
  assert.throws(() => manifests(dir, '1.7.2', notes));
  fs.unlinkSync(path.join(dir, 'unexpected'));
  manifests(dir, '1.7.2', notes);
  const read = file => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const fallback = read('latest.json');
  for (const [kind, extension] of [['msi', '_en-US.msi'], ['nsis', '-setup.exe']]) {
    const target = 'windows-x86_64-' + kind;
    const manifest = read('latest-' + target + '.json');
    const url = 'https://github.com/haotemans/cockpit-tools/releases/download/v1.7.2/' + base + extension;
    assert.equal(manifest.url, url);
    assert.equal(manifest.signature, 'fixture' + extension);
    assert.equal(manifest.version, '1.7.2');
    assert.equal(manifest.notes, '定制版');
    assert.deepEqual(fallback.platforms[target], { url, signature: manifest.signature });
  }
  assert.deepEqual(fallback.platforms['windows-x86_64'], fallback.platforms['windows-x86_64-msi']);
});
