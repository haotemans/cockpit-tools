// Only trusted main runs this step. Never execute code from the candidate here.
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const upstream = 'jlcodes99/cockpit-tools';
const fork = 'haotemans/cockpit-tools';
const stable = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const protectedPaths = [
  '.github/workflows', '.github/actions', 'scripts/custom-updater', 'README.md', 'AGENTS.md', 'HANDOFF.md',
  'scripts/check_locales.cjs', 'scripts/check_locales.test.cjs',
];
const removedLocale = /^src\/locales\/(ar|cs|de|es|fr|id|it|ja|ko|pl|pt-br|ru|tr|vi|zh-tw)\.json$/;

function needsRelease(latest, published) {
  const tag = latest.tag_name;
  if (latest.draft || latest.prerelease || !stable.test(tag)) throw Error('Expected an upstream stable vX.Y.Z release');
  const next = tag.slice(1).split('.').map(Number);
  for (const release of published) {
    if (release.draft || release.prerelease || !stable.test(release.tag_name)) continue;
    const prev = release.tag_name.slice(1).split('.').map(Number);
    const cmp = next[0] - prev[0] || next[1] - prev[1] || next[2] - prev[2];
    if (cmp <= 0) return false;
  }
  return true;
}

function git(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...opts }).trimEnd();
}

// A private index keeps even a failed merge out of the working tree. Anything
// beyond fork-owned files and explicitly removed language packs needs review.
function mergeCandidate(base, incoming, cwd = process.cwd()) {
  const run = (...args) => git(args, { cwd });
  const result = spawnSync('git', ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', base, incoming],
    { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error || ![0, 1].includes(result.status)) throw result.error || Error(result.stderr);
  const [tree, ...paths] = result.stdout.split('\0').filter(Boolean);
  const local = name => protectedPaths.some(p => name === p || name.startsWith(p + '/')) || removedLocale.test(name);
  const unresolved = paths.filter(p => !local(p));
  if (unresolved.length || (result.status && !paths.length)) {
    throw Error('需要人工合并，保留当前定制版。冲突文件 ' + JSON.stringify(unresolved));
  }
  if (run('merge-base', base, incoming) === incoming) return base;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cockpit-index-'));
  try {
    const index = (...args) => git(args, { cwd, env: { ...process.env, GIT_INDEX_FILE: path.join(tmp, 'index') } });
    index('read-tree', tree);
    const owned = [...new Set([tree, base].flatMap(ref =>
      run('ls-tree', '-r', '--name-only', '-z', ref, '--', ...protectedPaths, 'src/locales')
        .split('\0').filter(file => file && local(file))))];
    if (owned.length) index('restore', '--source=' + base, '--staged', '--', ...owned);
    index('diff', '--cached', '--check', base);
    return run('commit-tree', index('write-tree'), '-p', base, '-p', incoming, '-m',
      '同步 Cockpit Tools 官方稳定版 ' + incoming.slice(0, 12) + '，保留定制配置');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  const { GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA, GITHUB_OUTPUT, RUNNER_TEMP } = process.env;
  if (GITHUB_REPOSITORY !== fork || GITHUB_REF !== 'refs/heads/main' || git(['rev-parse', 'HEAD']) !== GITHUB_SHA)
    throw Error('Only the checked-out fork main may prepare an update');
  const api = endpoint => JSON.parse(execFileSync('gh', ['api', 'repos/' + endpoint], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  }));
  const latest = api(upstream + '/releases/latest');
  const tag = latest.tag_name;
  const published = api(fork + '/releases?per_page=100');
  if (!needsRelease(latest, published)) {
    console.log('定制版已包含当前稳定版，跳过编译。');
    return;
  }
  if (git(['rev-parse', '--is-shallow-repository']) === 'true') {
    git(['fetch', '--no-tags', '--unshallow', 'origin', GITHUB_SHA]);
  }
  git(['fetch', '--no-tags', 'https://github.com/' + upstream + '.git', 'refs/tags/' + tag]);
  const incoming = git(['rev-parse', 'FETCH_HEAD^{commit}']);
  const candidate = mergeCandidate(GITHUB_SHA, incoming);
  const version = tag.slice(1);
  for (const file of ['package.json', 'src-tauri/tauri.conf.json']) {
    if (JSON.parse(git(['show', candidate + ':' + file])).version !== version)
      throw Error('Version mismatch in ' + file);
  }
  const directory = path.join(RUNNER_TEMP, 'source');
  fs.mkdirSync(directory);
  fs.writeFileSync(path.join(directory, 'commit'), candidate + '\n');
  if (candidate !== GITHUB_SHA) {
    const ref = 'refs/custom-updater/candidate';
    git(['update-ref', ref, candidate]);
    git(['bundle', 'create', path.join(directory, 'sync.bundle'), ref, '^' + GITHUB_SHA]);
  }
  fs.appendFileSync(GITHUB_OUTPUT, 'version=' + version + '\ncommit=' + candidate + '\n');
  console.log('待验证的定制版', version, candidate);
}

if (require.main === module) main();
module.exports = { mergeCandidate, needsRelease, fork };
