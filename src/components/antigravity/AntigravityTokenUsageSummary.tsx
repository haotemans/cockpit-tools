import { LocalTokenSummary } from '../usage/LocalTokenSummary';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  hasRecentAntigravityTokenSync,
  peekCachedAntigravitySummaryByPreset,
  readCachedAntigravityUsageOverview,
  queryAntigravityTokenUsage,
  syncAntigravityTokenUsage,
  useAntigravityUsageRange,
} from '../../services/antigravityTokenUsageService';
import type {
  AntigravityUsageRangePreset,
  KpiSummary,
} from '../../types/antigravityTokenUsage';
import { formatAntigravityCacheHitRate } from '../../utils/antigravityUsageMetrics';
import {
  SESSION_USAGE_SUMMARY_PENDING,
  formatSessionUsageCount,
  formatSessionUsageTokensShort,
} from '../../utils/codexSessionUsageFormat';

export function AntigravityTokenUsageSummary({
  onOpenDetail,
}: {
  onOpenDetail: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage || i18n.language || 'en';
  const [range, setRange] = useAntigravityUsageRange();
  const [snapshot, setSnapshot] = useState<{
    range: AntigravityUsageRangePreset;
    kpi: KpiSummary | null;
  } | null>(null);
  const [syncingRange, setSyncingRange] = useState<AntigravityUsageRangePreset | null>(null);
  const [failure, setFailure] = useState<{
    range: AntigravityUsageRangePreset;
    refreshed: boolean;
    detail: string;
  } | null>(null);
  const reqSeqRef = useRef(0);
  const didMountCheckRef = useRef(false);

  const loadForRange = useCallback(
    async (targetRange: AntigravityUsageRangePreset, forceSync: boolean) => {
      const seq = ++reqSeqRef.current;
      setFailure(null);
      const memHit = peekCachedAntigravitySummaryByPreset(targetRange);
      if (memHit) {
        setSnapshot({ range: targetRange, kpi: memHit.summary.kpi });
      }
      setSyncingRange(forceSync ? targetRange : null);

      let refreshed = forceSync;
      const query = { preset: targetRange, pageSize: 1 };
      try {
        if (!memHit && !forceSync) {
          const cached = await readCachedAntigravityUsageOverview(targetRange).catch(() => null);
          if (seq !== reqSeqRef.current) return { seq, refreshed };
          if (cached) {
            setSnapshot({ range: targetRange, kpi: cached });
            setSyncingRange(targetRange);
            refreshed = true;
          }
        }
        const result = refreshed
          ? await syncAntigravityTokenUsage(false, query)
          : await queryAntigravityTokenUsage(query);
        if (seq === reqSeqRef.current) {
          setSnapshot({ range: targetRange, kpi: result.summary.kpi });
        }
      } catch (error) {
        if (seq === reqSeqRef.current) {
          setFailure({ range: targetRange, refreshed, detail: String(error) });
          setSnapshot((previous) => previous?.range === targetRange
            ? previous
            : { range: targetRange, kpi: null });
        }
      } finally {
        if (refreshed && seq === reqSeqRef.current) {
          setSyncingRange(null);
        }
      }
      return { seq, refreshed };
    },
    [],
  );

  useEffect(() => {
    void loadForRange(range, false).then(({ seq, refreshed }) => {
      if (seq !== reqSeqRef.current || didMountCheckRef.current) return;
      didMountCheckRef.current = true;
      if (!refreshed && !hasRecentAntigravityTokenSync(4_000)) void loadForRange(range, true);
    });
    return () => {
      reqSeqRef.current++;
    };
  }, [loadForRange, range]);

  const currentSnapshot = snapshot?.range === range ? snapshot : null;
  const kpi = currentSnapshot
    ? currentSnapshot.kpi
    : peekCachedAntigravitySummaryByPreset(range)?.summary.kpi;
  const initialLoaded = currentSnapshot !== null || kpi != null;
  const syncing = syncingRange === range;
  const exact = kpi?.exact;
  const cacheTotal =
    (exact?.cacheReadTokens ?? 0) + (exact?.cacheWriteTokens ?? 0);
  const ready = kpi != null;
  const failureHint = failure?.range === range ? t(
    failure.refreshed ? 'antigravityTokenUsage.errors.syncFailed' : 'antigravityTokenUsage.errors.loadFailed',
    { error: failure.detail },
  ) : undefined;

  const metrics = useMemo(
    () => [
      {
        key: 'input',
        label: t('antigravityTokenUsage.summary.input', 'Input'),
        value: ready
          ? formatSessionUsageTokensShort(exact?.inputTokens ?? 0, lang)
          : SESSION_USAGE_SUMMARY_PENDING,
        exactTitle: ready
          ? formatSessionUsageCount(exact?.inputTokens ?? 0)
          : undefined,
        className: '',
      },
      {
        key: 'thinking',
        label: t('antigravityTokenUsage.summary.thinking', 'Thinking'),
        value: ready
          ? formatSessionUsageTokensShort(exact?.thinkingTokens ?? 0, lang)
          : SESSION_USAGE_SUMMARY_PENDING,
        exactTitle: ready
          ? formatSessionUsageCount(exact?.thinkingTokens ?? 0)
          : undefined,
        className: 'is-thinking',
      },
      {
        key: 'output',
        label: t('antigravityTokenUsage.summary.output', 'Output'),
        value: ready
          ? formatSessionUsageTokensShort(exact?.outputTokens ?? 0, lang)
          : SESSION_USAGE_SUMMARY_PENDING,
        exactTitle: ready
          ? formatSessionUsageCount(exact?.outputTokens ?? 0)
          : undefined,
        className: '',
      },
      {
        key: 'cache',
        label: t('antigravityTokenUsage.summary.cache', 'Cache'),
        value: ready
          ? formatSessionUsageTokensShort(cacheTotal, lang)
          : SESSION_USAGE_SUMMARY_PENDING,
        exactTitle: ready ? formatSessionUsageCount(cacheTotal) : undefined,
        className: '',
      },
      {
        key: 'cache-hit-rate',
        label: t('antigravityTokenUsage.activity.cacheHit', 'Cache hit rate'),
        value: formatAntigravityCacheHitRate(exact, lang),
        exactTitle: t(
          'antigravityTokenUsage.activity.cacheFormula',
          'Cache read ÷ (uncached input + cache write + cache read), using reported tokens.',
        ),
        className: '',
      },
      {
        key: 'total',
        label: t('antigravityTokenUsage.summary.total', 'Total'),
        value: ready
          ? formatSessionUsageTokensShort(exact?.totalTokens ?? 0, lang, 2)
          : SESSION_USAGE_SUMMARY_PENDING,
        exactTitle: ready
          ? formatSessionUsageCount(exact?.totalTokens ?? 0)
          : undefined,
        className: 'is-total',
      },
      {
        key: 'turns',
        label: t('antigravityTokenUsage.summary.turns', 'Turns'),
        value: ready
          ? formatSessionUsageCount(kpi?.totalTurns ?? 0)
          : SESSION_USAGE_SUMMARY_PENDING,
        exactTitle: ready
          ? `${formatSessionUsageCount(kpi?.totalConversations ?? 0)} ${t('antigravityTokenUsage.summary.sessionsUnit', 'sessions')}`
          : undefined,
        className: '',
      },
    ],
    [
      cacheTotal,
      exact,
      kpi?.totalConversations,
      kpi?.totalTurns,
      lang,
      ready,
      t,
    ],
  );

  return (
    <LocalTokenSummary
      range={range} setRange={setRange} metrics={metrics} ready={ready}
      initialLoaded={initialLoaded} syncing={syncing} failureHint={failureHint}
      onRefresh={() => void loadForRange(range, true)} onOpenDetail={onOpenDetail}
    />
  );
}
