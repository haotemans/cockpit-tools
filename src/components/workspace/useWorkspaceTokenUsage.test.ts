import assert from 'node:assert/strict';
import test from 'node:test';
import { deferred, loadHookModule, settlePromises } from '../../../tests/helpers/reactHookHarness';
import * as format from '../../utils/codexSessionUsageFormat';
import * as queries from '../../utils/codexSessionUsageQuery';
import type { CodexSessionUsageRange } from '../../utils/codexStatsRangePreference';

const report = (totalTokens: number) => ({
  lastSyncedAt: 100, totals: { totalTokens, cachedInputTokens: 20, reasoningOutputTokens: 2 },
  deferredFiles: 0, lastErrorCount: 0,
});
const bundle = (totalTokens: number) => ({
  summary: { kpi: { exact: { totalTokens }, estimated: { totalTokens: 200 } }, scan: { warnings: [] } },
});

function usageHarness(codex = {}, antigravity = {}) {
  let day = 1;
  const hooks = loadHookModule(new URL('./useWorkspaceTokenUsage.ts', import.meta.url), {
    '../../utils/codexSessionUsageFormat': format,
    '../../utils/codexSessionUsageQuery': queries,
    '../../hooks/useLocalCalendarRollover': { useLocalCalendarRollover: () => day },
    '../../services/codexInstanceService': {
      querySessionUsage: async () => ({ ...report(0), lastSyncedAt: null }),
      syncSessionUsage: async () => ({ report: report(75), errors: [] }),
      ...codex,
    },
    '../../services/antigravityTokenUsageService': {
      peekCachedAntigravitySummaryByPreset: () => null,
      readCachedAntigravityUsageOverview: async () => null,
      hasRecentAntigravityTokenSync: () => false,
      syncAntigravityTokenUsage: async () => bundle(25),
      ...antigravity,
    },
  });
  return {
    render: (range: CodexSessionUsageRange = 'all', codex = true, ag = true) =>
      hooks.render(() => hooks.exports.useWorkspaceTokenUsage(range, codex, ag)),
    async settle() { await settlePromises(); return hooks.flush(); },
    nextDay() { day++; },
  };
}

test('total uses exact local totals once across all instances and excludes estimates', async () => {
  const h = usageHarness();
  assert.equal(h.render().total, null);
  const current = await h.settle();
  assert.equal(current.pending, false);
  assert.equal(current.incomplete, false);
  assert.equal(current.total, 100);
  assert.equal(current.rows.length, 2);
});

test('a slow platform never creates a misleading total and obsolete ranges cannot overwrite the new one', async () => {
  const old = deferred<ReturnType<typeof bundle>>();
  const starts: Array<number | null> = [];
  const h = usageHarness({
    syncSessionUsage: async ({ query }: { query: { fromTimestamp: number | null } }) => {
      starts.push(query.fromTimestamp);
      return { report: report(75), errors: [] };
    },
  }, {
    syncAntigravityTokenUsage: async (_: boolean, { preset }: { preset: string }) =>
      preset === 'all' ? old.promise : bundle(10),
  });
  h.render();
  assert.equal((await h.settle()).total, null);
  assert.equal(h.render('today').total, null);
  assert.equal((await h.settle()).total, 85);
  old.resolve(bundle(9000));
  assert.equal((await h.settle()).total, 85);
  assert.equal(starts[0], null);
  assert.ok(starts[1]);
  h.nextDay();
  assert.equal(h.render('today').total, null);
  assert.equal((await h.settle()).total, 85);
  assert.equal(starts.length, 3);
});

test('partial sync and failure label cached totals, refresh recovers, disabled sources are never read', async () => {
  let fail = true;
  let calls = 0;
  const h = usageHarness({
    querySessionUsage: async () => { calls++; return report(20); },
    syncSessionUsage: async () => {
      calls++;
      if (fail) throw new Error('offline');
      return { report: report(0), errors: [] };
    },
  }, {
    syncAntigravityTokenUsage: async () => {
      const value = bundle(0);
      return fail ? { summary: { ...value.summary, scan: { warnings: ['partial'] } } } : value;
    },
  });
  h.render('all', false);
  assert.equal((await h.settle()).incomplete, true);
  assert.equal(calls, 0);
  h.render();
  const cached = await h.settle();
  assert.equal(cached.incomplete, true);
  assert.equal(cached.total, 20);
  fail = false;
  cached.refresh();
  h.render();
  const updated = await h.settle();
  assert.equal(updated.total, 0);
  assert.equal(updated.incomplete, false);
});

test('uncached sync failures stay unknown instead of turning into a zero total', async () => {
  const fail = async () => { throw new Error('unavailable'); };
  const h = usageHarness({ syncSessionUsage: fail }, { syncAntigravityTokenUsage: fail });
  h.render();
  const missing = await h.settle();
  assert.equal(missing.total, null);
  assert.equal(missing.incomplete, true);
  assert.equal(missing.pending, false);
});
