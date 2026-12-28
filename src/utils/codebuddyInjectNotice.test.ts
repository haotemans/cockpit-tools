import assert from 'node:assert/strict';
import test from 'node:test';
import zh from '../locales/zh-CN.json';
import { formatInjectNotice } from './codebuddyInjectNotice';

function lookup(dict: any, key: string): unknown {
  return key.split('.').reduce((node: any, part: string) => (node == null ? undefined : node[part]), dict);
}

/** 用真实语言包做 t：既验证文案取值，也能抓到 key 缺失。 */
function makeT(dict: any, missing: string[] = []): any {
  return (key: string, options?: Record<string, unknown>) => {
    const raw = lookup(dict, key);
    if (typeof raw !== 'string') {
      missing.push(key);
      return key;
    }
    return raw.replace(/\{\{\s*(\w+)\s*\}\}/g, (_all: string, name: string) =>
      String(options && name in options ? options[name] : ''),
    );
  };
}

test('formats the injected account and the 24h restart hint', () => {
  const missing: string[] = [];
  const t = makeT(zh, missing);
  const notice = formatInjectNotice(
    { accountLabel: 'test-account', target: 'vscode_ext', reloadHintCode: 'restart_vscode_24h' },
    t,
  );

  assert.deepEqual(missing, [], '用到的 key 必须都在 zh-CN.json 里');
  assert.ok(notice.includes('test-account'), '提示必须说明是哪个账号: ' + notice);
  assert.ok(notice.includes('VS Code'), '提示必须说明目标编辑器: ' + notice);
  assert.ok(notice.includes('24 小时'), '24 小时时间窗必须被表达: ' + notice);
  assert.ok(!notice.includes('{{'), '不能残留未替换的占位符: ' + notice);
});

test('jetbrains restart hint has no 24h window', () => {
  const t = makeT(zh);
  const notice = formatInjectNotice(
    { accountLabel: 'test-account', target: 'jetbrains', reloadHintCode: 'restart_ide' },
    t,
  );
  assert.ok(notice.includes('test-account'));
  assert.ok(notice.includes('JetBrains'), '提示必须说明目标编辑器: ' + notice);
  assert.ok(notice.includes('重启 IDE'), 'JetBrains 只需普通重启: ' + notice);
  assert.ok(!notice.includes('24 小时'), 'JetBrains 没有 24 小时刷新节律，不该出现时间窗: ' + notice);
});

test('cli hint tells the user a running cbc must be restarted', () => {
  const missing: string[] = [];
  const t = makeT(zh, missing);
  const notice = formatInjectNotice(
    { accountLabel: 'test-account', target: 'cli', reloadHintCode: 'restart_cli' },
    t,
  );

  assert.deepEqual(missing, [], '用到的 key 必须都在 zh-CN.json 里');
  assert.ok(notice.includes('test-account'));
  assert.ok(notice.includes('CodeBuddy CLI'), '提示必须说明目标是 CLI: ' + notice);
  assert.ok(notice.includes('退出重启'), '正在运行的 cbc 必须重启: ' + notice);
  assert.ok(!notice.includes('{{'), '不能残留未替换的占位符: ' + notice);
});

test('unknown target and code fall back instead of leaking raw codes', () => {
  const missing: string[] = [];
  const t = makeT(zh, missing);
  const notice = formatInjectNotice(
    { accountLabel: 'test-account', target: 'cursor_ext', reloadHintCode: 'restart_something' },
    t,
  );

  assert.deepEqual(missing, [], '兜底 key 也必须存在');
  assert.ok(!notice.includes('cursor_ext'), '原始 target 代码不该出现在用户面前: ' + notice);
  assert.ok(!notice.includes('restart_something'), '原始 hint 代码不该出现在用户面前: ' + notice);
  assert.ok(notice.includes('test-account'));
});

test('the Chinese resource defines all inject keys used by the formatter', () => {
  const required = [
    'codebuddyCn.injectToEditors',
    'codebuddyCn.injectToVSCodeExt',
    'codebuddyCn.injectToJetBrains',
    'codebuddyCn.injectToCli',
    'codebuddyCn.injectConfirm',
    'codebuddyCn.injectConfirmCli',
    'codebuddyCn.injectHint',
    'codebuddyCn.injectResult.vscodeExt',
    'codebuddyCn.injectResult.jetbrains',
    'codebuddyCn.injectResult.cli',
    'codebuddyCn.injectResult.unknown',
    'codebuddyCn.injectReloadHint.restartVscode24h',
    'codebuddyCn.injectReloadHint.restartIde',
    'codebuddyCn.injectReloadHint.restartCli',
    'codebuddyCn.injectReloadHint.unknown',
  ];
  for (const key of required) {
    assert.equal(typeof lookup(zh, key), 'string', key);
  }
});
