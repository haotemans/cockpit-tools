const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { fork } = require('./prepare.cjs');

const fingerprint = '96b8c0240806b96f9dcd50bf528b30a46d88028eab3ee242e47b14793cb40c63';
const read = file => fs.readFileSync(file, 'utf8');

function verifyUpdater(config) {
  const base = 'https://github.com/' + fork + '/releases/latest/download/';
  assert.deepEqual(config.endpoints, [base + 'latest-{{target}}.json', base + 'latest.json']);
  assert.equal(createHash('sha256').update(config.pubkey).digest('hex'), fingerprint, 'Unexpected updater public key');
}

function checkFork() {
  const config = JSON.parse(read('src-tauri/tauri.conf.json'));
  verifyUpdater(config.plugins.updater);
  assert.equal(config.identifier, 'com.jlcodes.cockpit-tools');
  assert.match(read('src-tauri/src/lib.rs'), /SetCurrentProcessExplicitAppUserModelID/);
  assert.match(read('src/stores/useAnnouncementStore.ts'), /withoutPromotions\(await/);
  assert.match(read('src/components/MfaVaultManager.tsx'), /renderMfaDigits\(/);
  assert.match(read('src/components/MfaQuickCodeSelect.tsx'), /renderMfaDigits\(/);
  assert.match(read('src/pages/CodexAccountsOverviewPanel.tsx'), /<CodexSessionUsageSummary overview/);
  assert.match(read('src/components/workspace/WorkspaceTokenUsage.tsx'), /useState<CodexSessionUsageRange>\('all'\)/);
  assert.match(read('src/i18n/index.ts'), /const DEFAULT_LANGUAGE = 'zh-cn'/);
  for (const file of ['src/components/workspace/WorkspaceHome.tsx', 'src/components/layout/ClassicDashboard.tsx']) {
    assert.match(read(file), /<WorkspaceTokenUsage\s*\/>/, file);
  }
  for (const file of [
    'src/App.tsx', 'src/types/navigation.ts', 'src/components/layout/ClassicDashboard.tsx',
    'src/components/layout/ClassicSideNav.tsx', 'src/components/layout/useSideNavEntries.ts',
    'src/components/workspace/WorkspaceNav.tsx', 'src/components/workspace/WorkspaceHome.tsx',
  ]) {
    assert.doesNotMatch(read(file), /api-relay|apikey[.-]?fun|sponsorEntryVisible|topPromoAd/i, file);
  }
  console.log('定制版更新源、签名公钥、任务栏、中文、2FA、Token 统计和推广入口检查通过。');
}

if (require.main === module) checkFork();
module.exports = { verifyUpdater };
