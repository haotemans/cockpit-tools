#!/usr/bin/env node
// Run with Node.js, Git and an authenticated gh. No local npm install needed.
const childProcess = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { fork } = require('./prepare.cjs');

const root = path.resolve(__dirname, '../..');
const output = path.join(root, 'target/cloud-build');
const workflow = 'windows-portable.yml';
const artifactName = 'cockpit-windows-x64';
const usage = [
  'node scripts/custom-updater/cloud-build.cjs             编译并下载当前 main 的 Windows x64 便携包',
  'node scripts/custom-updater/cloud-build.cjs --run 编号  继续当前提交的指定构建',
  'node scripts/custom-updater/cloud-build.cjs --release   只下载已发布的最新定制版 MSI 和签名',
].join('\n');

function run(command, args, stdout = 'pipe') {
  const result = childProcess.spawnSync(command, args, {
    cwd: root, stdio: ['ignore', stdout, stdout === 'inherit' ? 'inherit' : 'pipe'], encoding: 'utf8', windowsHide: true,
    timeout: stdout === 'inherit' ? 7_200_000 : 300_000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = result.stderr?.trim() || command + ' 执行失败';
    if (detail.includes('Actions has been disabled for this repository')) {
      throw Error(detail + '\n仓库已暂停 Actions，请维护者登录 https://github.com/' + fork + '/actions 恢复运行。');
    }
    throw Error(detail);
  }
  return result.stdout?.trim();
}

function api(endpoint, args = [], fd) {
  const body = run('gh', ['api', '--hostname', 'github.com', '-H', 'X-GitHub-Api-Version: 2026-03-10',
    'repos/' + fork + '/' + endpoint, ...args], fd);
  if (fd === undefined) return JSON.parse(body);
}

function validId(id) {
  if (!Number.isSafeInteger(id) || id <= 0) throw Error('无效的 GitHub 编号');
  return id;
}

function checkRun(runInfo, id, sha) {
  if (runInfo.id !== id || runInfo.repository.full_name !== fork || runInfo.head_branch !== 'main' ||
      runInfo.head_sha !== sha || runInfo.event !== 'workflow_dispatch' ||
      runInfo.path.split('@')[0] !== '.github/workflows/' + workflow) {
    throw Error('工作流、分支或提交不匹配，停止下载。');
  }
}

function watchRun(id, sha) {
  const endpoint = 'actions/runs/' + id;
  for (let attempt = 1; ; attempt++) {
    try {
      run('gh', ['run', 'watch', String(id), '-R', 'github.com/' + fork, '--interval', '20', '--compact', '--exit-status'], 'inherit');
      return api(endpoint);
    } catch (error) {
      // A disconnected watcher (e.g. unexpected EOF) does not stop the remote job.
      // Reconnect only to this run, never retry the dispatch POST.
      const current = api(endpoint);
      checkRun(current, id, sha);
      if (current.status === 'completed') return current;
      if (attempt >= 3 || error.code === 'ETIMEDOUT') throw error;
      console.warn('连接中断，继续跟踪同一云端运行 ' + id);
    }
  }
}

function selectArtifact(runInfo, id, sha, artifacts) {
  checkRun(runInfo, id, sha);
  if (runInfo.status !== 'completed' || runInfo.conclusion !== 'success') {
    throw Error('构建未成功，状态为 ' + (runInfo.conclusion || runInfo.status) + '。请查看上方运行链接。');
  }
  const matches = artifacts.filter(item => item.name === artifactName && !item.expired);
  if (matches.length !== 1 || matches[0].workflow_run?.id !== id || matches[0].workflow_run.head_sha !== sha) {
    throw Error('缺少唯一且未过期的本次构建产物。');
  }
  return matches[0];
}

function download(file, digest, write) {
  if (!/^sha256:[a-f0-9]{64}$/.test(digest)) throw Error('缺少有效的 GitHub SHA-256 摘要。');
  const verify = name => {
    const hash = createHash('sha256').update(fs.readFileSync(name)).digest('hex');
    if ('sha256:' + hash !== digest) throw Error('SHA-256 不匹配，未覆盖现有文件。');
  };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) {
    verify(file);
  } else {
    const tmp = file + '.part-' + process.pid;
    const fd = fs.openSync(tmp, 'wx');
    try {
      try { write(fd); } finally { fs.closeSync(fd); }
      verify(tmp);
      fs.linkSync(tmp, file);
    } finally {
      fs.unlinkSync(tmp);
    }
  }
  console.log('已校验', file, '\n', digest);
}

function downloadRelease() {
  const release = api('releases/latest');
  const tag = release.tag_name;
  if (release.draft || release.prerelease || !/^v\d+\.\d+\.\d+$/.test(tag)) throw Error('未找到稳定版。');
  console.log('下载已有正式版 ' + tag + '，本次未触发编译。');
  const msi = 'Cockpit.Tools_' + tag.slice(1) + '_x64_en-US.msi';
  for (const name of [msi, msi + '.sig']) {
    const asset = release.assets.find(item => item.name === name);
    if (!asset) throw Error('发行版缺少 ' + name);
    download(path.join(output, 'releases', tag, name), asset.digest, fd =>
      api('releases/assets/' + validId(asset.id), ['-H', 'Accept: application/octet-stream'], fd));
  }
}

function main(args, outputDir = output) {
  if (args.length === 1 && args[0] === '--help') return console.log(usage);
  if (args.length === 1 && args[0] === '--release') return downloadRelease();
  if (args.length && !(args.length === 2 && args[0] === '--run' && /^[1-9]\d*$/.test(args[1]))) throw Error(usage);
  const sha = run('git', ['rev-parse', 'HEAD']);
  let id;
  if (args.length) {
    id = validId(Number(args[1]));
    checkRun(api('actions/runs/' + id), id, sha);
  } else {
    if (run('git', ['status', '--porcelain']) || sha !== api('git/ref/heads/main').object.sha) {
      throw Error('本地工作区有改动或 HEAD 与 GitHub main 不一致。请先核对并推送要编译的提交。');
    }
    const result = api('actions/workflows/' + workflow + '/dispatches', ['-X', 'POST', '-f', 'ref=main']);
    id = validId(result.workflow_run_id);
  }
  console.log('https://github.com/' + fork + '/actions/runs/' + id);
  console.log('中断后可继续运行 node scripts/custom-updater/cloud-build.cjs --run ' + id);
  const endpoint = 'actions/runs/' + id;
  const info = watchRun(id, sha);
  const artifact = selectArtifact(info, id, sha, api(endpoint + '/artifacts').artifacts);
  const file = path.join(outputDir, 'runs', String(id), 'Cockpit.Tools_' + sha.slice(0, 12) + '_x64-portable.zip');
  download(file, artifact.digest, fd => api('actions/artifacts/' + validId(artifact.id) + '/zip', [], fd));
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { download, main, selectArtifact };
