const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { fork } = require('./prepare.cjs');
const childProcess = require('node:child_process');
const { download, main, selectArtifact } = require('./cloud-build.cjs');

const sha = 'a'.repeat(40);
const run = {
  id: 42, head_sha: sha, repository: { full_name: fork }, head_branch: 'main',
  path: '.github/workflows/windows-portable.yml', event: 'workflow_dispatch',
  status: 'completed', conclusion: 'success',
};
const artifact = {
  name: 'cockpit-windows-x64', expired: false, workflow_run: { id: 42, head_sha: sha },
};

test('云端受阻时直接报告错误，恢复后只跟踪本次运行，续传不重复触发', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cockpit-run-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let blocked = true;
  let dispatches = 0;
  let downloads = 0;
  let watches = 0;
  const data = Buffer.from('sample archive');
  const digest = 'sha256:' + createHash('sha256').update(data).digest('hex');
  const json = value => ({ status: 0, stdout: JSON.stringify(value) });
  t.mock.method(childProcess, 'spawnSync', (command, args, options) => {
    if (command === 'git' && args[0] === 'rev-parse') return { status: 0, stdout: sha };
    if (command === 'git' && args[0] === 'status') return { status: 0, stdout: '' };
    assert.equal(command, 'gh');
    if (args[0] === 'run') {
      assert.deepEqual(args.slice(1, 3), ['watch', '42']);
      if (++watches === 1) return { status: 1, stderr: 'unexpected EOF' };
      return { status: 0 };
    }
    const prefix = 'repos/' + fork + '/';
    const endpoint = args.find(arg => arg.startsWith(prefix))?.slice(prefix.length);
    switch (endpoint) {
      case 'git/ref/heads/main': return json({ object: { sha } });
      case 'actions/workflows/windows-portable.yml/dispatches':
        assert.deepEqual(args.slice(-4), ['-X', 'POST', '-f', 'ref=main']);
        dispatches++;
        if (blocked) return { status: 1, stderr: 'HTTP 422: Actions has been disabled for this repository.' };
        return json({ workflow_run_id: 42 });
      case 'actions/runs/42': return json(watches === 1 ? { ...run, status: 'in_progress', conclusion: null } : run);
      case 'actions/runs/42/artifacts': return json({ artifacts: [{ ...artifact, id: 88, digest }] });
      case 'actions/artifacts/88/zip':
        downloads++;
        fs.writeFileSync(options.stdio[1], data);
        return { status: 0 };
      default: assert.fail('意外的调用 ' + args.join(' '));
    }
  });
  assert.throws(() => main([], dir), /422.*\n.*暂停 Actions/);
  assert.deepEqual(fs.readdirSync(dir), []);
  blocked = false;
  main([], dir);
  main(['--run', '42'], dir);
  assert.equal(dispatches, 2);
  assert.equal(watches, 3);
  assert.equal(downloads, 1);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'runs/42/Cockpit.Tools_aaaaaaaaaaaa_x64-portable.zip')), data);
});

test('只选本仓库指定提交的成功手动构建', () => {
  assert.equal(selectArtifact(run, 42, sha, [artifact]), artifact);
  for (const other of [
    { id: 41 }, { head_sha: 'older' }, { repository: { full_name: 'other/fork' } },
    { head_branch: 'dev' }, { event: 'push' }, { path: '.github/workflows/other.yml' },
    { status: 'queued' }, { conclusion: 'failure' }, { conclusion: 'cancelled' },
  ]) {
    assert.throws(() => selectArtifact({ ...run, ...other }, 42, sha, [artifact]));
  }
});

test('拒绝过期、重复、缺失及其他运行或提交的产物', () => {
  for (const items of [
    [], [artifact, artifact], [{ ...artifact, expired: true }], [{ ...artifact, name: 'older' }],
    [{ ...artifact, workflow_run: null }], [{ ...artifact, workflow_run: { id: 41, head_sha: sha } }],
    [{ ...artifact, workflow_run: { id: 42, head_sha: 'older' } }],
  ]) {
    assert.throws(() => selectArtifact(run, 42, sha, items), /产物/);
  }
});

test('校验完整下载，拒绝损坏的内容并保留原文件', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cockpit-download-'));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  const file = path.join(dir, 'example.zip');
  const data = Buffer.from([0x50, 0x4b, 0x00, 0xff]);
  const digest = 'sha256:' + createHash('sha256').update(data).digest('hex');
  const write = fd => fs.writeFileSync(fd, data);
  assert.throws(() => download(file, null, write), /摘要/);
  assert.throws(() => download(file, digest, fd => fs.writeFileSync(fd, 'partial')), /不匹配/);
  assert.throws(() => download(file, digest, () => { throw Error('aborted'); }), /aborted/);
  assert.deepEqual(fs.readdirSync(dir), []);
  download(file, digest, write);
  assert.deepEqual(fs.readFileSync(file), data);
  download(file, digest, () => assert.fail('重复下载'));
  fs.writeFileSync(file, 'existing');
  assert.throws(() => download(file, digest, write), /不匹配/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'existing');
  assert.deepEqual(fs.readdirSync(dir), ['example.zip']);
});
