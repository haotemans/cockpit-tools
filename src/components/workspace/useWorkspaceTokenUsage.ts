import { useEffect, useRef, useState } from 'react';
import { useLocalCalendarRollover } from '../../hooks/useLocalCalendarRollover';
import {
  hasRecentAntigravityTokenSync, peekCachedAntigravitySummaryByPreset, queryAntigravityTokenUsage,
  readCachedAntigravityUsageOverview, syncAntigravityTokenUsage,
} from '../../services/antigravityTokenUsageService';
import { querySessionUsage, syncSessionUsage } from '../../services/codexInstanceService';
import { hasTrustedSessionUsageCache } from '../../utils/codexSessionUsageFormat';
import { buildCodexSessionUsageQuery } from '../../utils/codexSessionUsageQuery';
import type { CodexSessionUsageRange } from '../../utils/codexStatsRangePreference';

type Source = 'codex' | 'antigravity';
interface Reading {
  tokens: number | null;
  pending: boolean;
  incomplete: boolean;
}

const initial: Reading = { tokens: null, pending: true, incomplete: false };

// The platform totals already account for cache and reasoning. T3 and proxy
// activity may mirror these same requests and cannot be added independently.
async function readUsage(source: Source, range: CodexSessionUsageRange, mode: 'cache' | 'sync' | 'refresh') {
  if (source === 'codex') {
    const query = buildCodexSessionUsageQuery(range);
    const sync = mode === 'cache' ? null : await syncSessionUsage({ rebuild: false, query });
    const report = sync?.report ?? await querySessionUsage(query);
    if (!hasTrustedSessionUsageCache(report)) return null;
    return {
      tokens: report.totals.totalTokens,
      incomplete: report.deferredFiles > 0 || report.lastErrorCount > 0
        || !!sync?.errors.length || !!sync?.deferredFiles,
    };
  }
  if (mode === 'cache') {
    const kpi = peekCachedAntigravitySummaryByPreset(range)?.summary.kpi
      ?? await readCachedAntigravityUsageOverview(range);
    return kpi ? { tokens: kpi.exact.totalTokens, incomplete: false } : null;
  }
  const query = { preset: range, pageSize: 1 };
  const { summary } = mode === 'sync' && hasRecentAntigravityTokenSync()
    ? await queryAntigravityTokenUsage(query)
    : await syncAntigravityTokenUsage(false, query);
  return { tokens: summary.kpi.exact.totalTokens, incomplete: summary.scan.warnings.length > 0 };
}

function useReading(source: Source, enabled: boolean, range: CodexSessionUsageRange, day: number, refresh: number) {
  const scope = range + '/' + day;
  const [state, setState] = useState({ scope, ...initial });
  const lastRefresh = useRef(refresh);
  useEffect(() => {
    const manual = lastRefresh.current !== refresh;
    lastRefresh.current = refresh;
    if (!enabled) {
      setState({ scope, ...initial });
      return;
    }
    let cancelled = false;
    setState(old => old.scope === scope ? { ...old, pending: true } : { scope, ...initial });
    void (async () => {
      if (!manual) {
        const cached = await readUsage(source, range, 'cache').catch(() => null);
        if (cancelled) return;
        if (cached) setState({ scope, ...cached, pending: true });
      }
      const fresh = await readUsage(source, range, manual ? 'refresh' : 'sync').catch(() => null);
      if (cancelled) return;
      setState(old => fresh
        ? { scope, ...fresh, pending: false }
        : { ...old, pending: false, incomplete: true });
    })();
    return () => { cancelled = true; };
  }, [enabled, source, scope, range, refresh]);

  return enabled ? { source, ...(state.scope === scope ? state : initial) } : null;
}

export function useWorkspaceTokenUsage(range: CodexSessionUsageRange, codex: boolean, antigravity: boolean) {
  const [refresh, setRefresh] = useState(0);
  const day = useLocalCalendarRollover(range !== 'all' && (codex || antigravity));
  const rows = [
    useReading('codex', codex, range, day, refresh),
    useReading('antigravity', antigravity, range, day, refresh),
  ].filter(row => row !== null);
  const pending = rows.some(row => row.pending);
  const incomplete = rows.some(row => row.incomplete);
  const known = rows.flatMap(row => row.tokens === null ? [] : [row.tokens]);
  // Don't briefly show a single platform's value as the whole total during loading.
  const total = !known.length || rows.some(row => row.pending && row.tokens === null)
    ? null : known.reduce((sum, tokens) => sum + tokens, 0);
  return { rows, total, pending, incomplete, refresh: () => setRefresh(value => value + 1) };
}
