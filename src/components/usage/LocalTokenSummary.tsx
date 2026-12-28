import '../../styles/pages/antigravity-token-usage.css';
import { useTranslation } from 'react-i18next';
import { BarChart3, ChartNoAxesCombined, RefreshCw } from 'lucide-react';
import { SingleSelectFilterDropdown } from '../SingleSelectFilterDropdown';

const QUICK_RANGES = ['today', '7d', '30d', 'month', 'all'] as const;
type Range = typeof QUICK_RANGES[number];

interface LocalTokenSummaryProps {
  range: Range;
  setRange: (value: Range) => void;
  metrics: { key: string; label: string; value: string; exactTitle?: string; className: string }[];
  ready: boolean;
  initialLoaded: boolean;
  syncing: boolean;
  failureHint?: string;
  onRefresh: () => void;
  onOpenDetail: () => void;
}

export function LocalTokenSummary({
  range, setRange, metrics, ready, initialLoaded, syncing, failureHint, onRefresh, onOpenDetail,
}: LocalTokenSummaryProps) {
  const { t } = useTranslation();
  return (
    <div className="ag-token-summary-container">
      <div className="ag-token-summary">
        <div className="ag-token-summary__leading">
          <span className="ag-token-summary__badge">
            <BarChart3 size={14} />
            <span>{t('antigravityTokenUsage.summary.badge', 'Local Tokens')}</span>
          </span>
          <div
            className="ag-token-summary__ranges"
            role="group"
            aria-label={t('antigravityTokenUsage.range.label', 'Time Range')}
          >
            {QUICK_RANGES.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`ag-token-summary__range-btn${range === preset ? ' is-active' : ''}`}
                aria-pressed={range === preset}
                onClick={() => setRange(preset)}
              >
                {t(`antigravityTokenUsage.range.${preset}`, preset)}
              </button>
            ))}
          </div>
          <div className="ag-token-summary__range-select">
            <SingleSelectFilterDropdown
              value={range}
              ariaLabel={t('antigravityTokenUsage.range.label', 'Time Range')}
              options={QUICK_RANGES.map((preset) => ({
                value: preset,
                label: t(`antigravityTokenUsage.range.${preset}`, preset),
              }))}
              onChange={(preset) => setRange(preset as Range)}
            />
          </div>
          {!initialLoaded || syncing ? (
            <span
              className="ag-token-summary__status is-scanning"
              title={t(initialLoaded ? 'antigravityTokenUsage.summary.updating' : 'antigravityTokenUsage.summary.scanning')}
              role="status"
            >
              {!initialLoaded
                ? t('antigravityTokenUsage.summary.scanning', 'Scanning…')
                : t('antigravityTokenUsage.summary.updating', 'Updating…')}
            </span>
          ) : failureHint ? (
            <span className="ag-token-summary__status" title={failureHint} aria-label={failureHint} role="alert">
              {t('common.failed')}
            </span>
          ) : null}
        </div>

        <div className="ag-token-summary__metrics">
          {metrics.map((metric) => (
            <span
              key={metric.key}
              className={`ag-token-summary__metric ${metric.className}`.trim()}
              title={metric.exactTitle}
            >
              <em>{metric.label}</em>
              <strong className={ready ? undefined : 'is-pending'}>
                {metric.value}
              </strong>
            </span>
          ))}
        </div>

        <div className="ag-token-summary__actions">
          <button
            type="button"
            className="ag-token-summary__icon-btn"
            title={t('antigravityTokenUsage.actions.refresh', 'Refresh')}
            aria-label={t('antigravityTokenUsage.actions.refresh', 'Refresh')}
            onClick={onRefresh}
            disabled={syncing}
          >
            <RefreshCw size={13} className={syncing ? 'spin' : undefined} />
          </button>
          <button
            type="button"
            className="ag-token-summary__detail"
            onClick={onOpenDetail}
            title={t('antigravityTokenUsage.summary.detail', 'Details')}
            aria-label={t('antigravityTokenUsage.summary.detail', 'Details')}
          >
            <ChartNoAxesCombined size={14} aria-hidden="true" />
            <span>{t('antigravityTokenUsage.summary.detail', 'Details')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
