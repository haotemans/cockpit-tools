import { useState } from 'react';
import { ChartColumn, RefreshCw, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePlatformLayoutStore } from '../../stores/usePlatformLayoutStore';
import { useRemoteConfigStore } from '../../stores/useRemoteConfigStore';
import { formatSessionUsageCount, formatSessionUsageTokensShort } from '../../utils/codexSessionUsageFormat';
import { normalizeCodexSessionUsageRange, type CodexSessionUsageRange } from '../../utils/codexStatsRangePreference';
import { getPlatformLabel, renderPlatformIcon } from '../../utils/platformMeta';
import { SingleSelectDropdown } from '../SingleSelectDropdown';
import { formatEditorialPercent } from '../usage/usageMonotoneMath';
import { useWorkspaceTokenUsage } from './useWorkspaceTokenUsage';

const ranges = ['all', 'today', '7d', '30d', 'month'] as const;

export function WorkspaceTokenUsage() {
  const { t, i18n } = useTranslation();
  const [range, setRange] = useState<CodexSessionUsageRange>('all');
  const hidden = useRemoteConfigStore(state => state.hiddenPlatformIds);
  const disabled = usePlatformLayoutStore(state => state.disabledPlatformIds);
  const excluded = new Set([...hidden, ...disabled]);
  const { rows, total, pending, incomplete, refresh } = useWorkspaceTokenUsage(
    range, !excluded.has('codex'), !excluded.has('antigravity') || !excluded.has('antigravity_ide'),
  );
  if (!rows.length) return null;

  const label = t('workspaceUi.localTokenTotal');
  const refreshLabel = t(pending ? 'codex.sessionUsage.summary.updating' : 'codex.sessionUsage.actions.refresh');
  const amount = (value: number | null) => value === null ? '—' : (
    <span title={formatSessionUsageCount(value)}>{formatSessionUsageTokensShort(value, i18n.language, 2)}</span>
  );
  const showShares = total !== null && total > 0 && rows.length > 1 && rows.every(row => row.tokens !== null);
  return (
    <section className="workspace-tokens" aria-label={label} aria-busy={pending}>
      <div className="workspace-tokens-total" aria-live="polite">
        <div title={t('workspaceUi.tokenScope')}><ChartColumn size={15} />{label}</div>
        <strong>{amount(total)}</strong>
        {incomplete && <span role="status">{t('workspaceUi.tokenIncomplete')}</span>}
      </div>
      <div className="workspace-tokens-split">
        <div className="workspace-tokens-legend">
          {rows.map(({ source, tokens, incomplete: partial }) => (
            <div key={source}>
              {renderPlatformIcon(source, 16)}{getPlatformLabel(source, t)}
              <strong>{amount(tokens)}</strong>
              {showShares && tokens !== null && <span>{formatEditorialPercent(tokens / total)}</span>}
              {partial && <TriangleAlert size={14} aria-label={t('workspaceUi.tokenIncomplete')} />}
            </div>
          ))}
        </div>
        {rows.length > 1 && <div className="workspace-tokens-bar" aria-hidden="true">
          {showShares && rows.map(({ source, tokens }) => (
            <span key={source} style={{ flexGrow: tokens ?? 0 }} />
          ))}
        </div>}
      </div>
      <div className="workspace-tokens-actions">
        <SingleSelectDropdown variant="compact" value={range} menuWidth={150}
          options={ranges.map(value => ({ value, label: t(`codex.sessionUsage.range.${value}`) }))}
          ariaLabel={t('codex.sessionUsage.range.label')}
          onChange={value => setRange(normalizeCodexSessionUsageRange(value))} />
        <button type="button" className="workspace-icon-btn" title={refreshLabel} aria-label={refreshLabel}
          onClick={refresh} disabled={pending}>
          <RefreshCw size={16} className={pending ? 'spin' : undefined} />
        </button>
      </div>
    </section>
  );
}
