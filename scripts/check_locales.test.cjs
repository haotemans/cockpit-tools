const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { checkChineseResources } = require('./check_locales.cjs');

test('英文缺少 2FA 文案不阻断构建，英文和默认值也不能替代缺失的中文', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cockpit-zh-check-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['src/locales', 'src-tauri/src', 'crates/cockpit-core/src']) {
    fs.mkdirSync(path.join(root, dir), { recursive: true });
  }
  const write = (file, content) => fs.writeFileSync(path.join(root, file), content);
  write('src/view.tsx', "t('mfaVault.sort'); t('mfaVault.cards', '卡片视图');");
  write('src-tauri/src/main.rs', 'i18n::translate(lang, "common.refresh", &[]);');
  write('crates/cockpit-core/src/lib.rs', 'i18n::translate(lang, "common.cancel", &[]);');
  const file = 'src/locales/zh-CN.json';
  assert.throws(() => checkChineseResources(root), /zh-CN\.json/);
  write(file, JSON.stringify({
    mfaVault: { sort: '排序', cards: '卡片视图' },
    common: { refresh: '刷新', cancel: '取消' },
  }));
  const result = checkChineseResources(root);
  assert.equal(result.references, 4);
  assert.deepEqual(result.missing, []);

  // 两份英文资源都有卡片标签，但尚未补上 2FA 排序按钮。
  for (const language of ['en', 'en-US']) {
    write(`src/locales/${language}.json`, JSON.stringify({ mfaVault: { cards: 'Cards' } }));
  }
  assert.deepEqual(checkChineseResources(root), result);

  write(file, JSON.stringify({ mfaVault: { sort: '排序' }, common: { refresh: ' ' } }));
  assert.deepEqual(checkChineseResources(root).missing.map(item => item.key).sort(), [
    'common.cancel', 'common.refresh', 'mfaVault.cards',
  ]);
});
