// Run from the trusted checkout after minisign verifies both installer signatures.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { fork } = require('./prepare.cjs');
const { buildTargetManifests } = require('../release/build_target_latest_json.cjs');

function manifests(dir, version, notesFile) {
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const targets = ['windows-x86_64-msi', 'windows-x86_64-nsis'];
  const prefix = 'Cockpit.Tools_' + version + '_x64';
  const binaries = [prefix + '_en-US.msi', prefix + '-setup.exe', prefix + '-portable.zip'];
  assert.deepEqual(fs.readdirSync(dir).sort(), binaries.flatMap(name => [name, name + '.sig']).sort());
  const publishedAt = new Date().toISOString();
  const outputs = buildTargetManifests({
    assetsDir: dir, outputDir: dir, repo: fork, version, notesFile, targets, publishedAt,
  });
  const platforms = {};
  for (const [index, file] of outputs.entries()) {
    const { url, signature } = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(url, 'https://github.com/' + fork + '/releases/download/v' + version + '/' + binaries[index]);
    assert.ok(signature.trim());
    platforms[targets[index]] = { url, signature };
  }
  // Older Tauri builds may request an architecture without an installer suffix.
  platforms['windows-x86_64'] = platforms['windows-x86_64-msi'];
  const latest = { version, notes: fs.readFileSync(notesFile, 'utf8').trim(), pub_date: publishedAt, platforms };
  fs.writeFileSync(path.join(dir, 'latest.json'), JSON.stringify(latest, null, 2) + '\n');
}

if (require.main === module) manifests(...process.argv.slice(2));
module.exports = { manifests };
