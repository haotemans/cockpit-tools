import { ArrowUpRight, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { initializeApiKeyFunVault, subscribeApiKeyFunVault, type ManagedApiKey } from '../../services/apiKeyFunVault';
import { useRemoteConfigStore } from '../../stores/useRemoteConfigStore';
import { APIKEY_FUN_DIRECT_ENDPOINT, APIKEY_FUN_GLOBAL_ENDPOINT, buildApiKeyFunProviderBaseUrl } from '../../utils/apikeyFunLinks';
import {
  formatNumber, maskKey, prefillRelayTarget, selectedRelayKey, usagePrimaryValue, useApiKeyFunReadings, useRelaySelection,
} from '../apiKeyFun/useApiKeyFunReadings';
import apiKeyFunIcon from '../../assets/icons/apikey-fun.png';
import './workspaceRelay.css';

interface Props {
  open: () => void;
}

export function WorkspaceRelay({ open }: Props) {
  const { t } = useTranslation();
  const [keys, setKeys] = useState<ManagedApiKey[]>([]);
  const [load, setLoad] = useState<'loading' | 'failed' | 'ready'>('loading');
  const { keyId, mainland } = useRelaySelection();
  useRemoteConfigStore(state => state.state.relayRoutes?.revision);
  const item = selectedRelayKey(keys, keyId);
  const baseUrl = buildApiKeyFunProviderBaseUrl(mainland ? APIKEY_FUN_DIRECT_ENDPOINT : APIKEY_FUN_GLOBAL_ENDPOINT);
  const { usage, queryingUsage, apiKeyFunModelCatalog, queryError, modelsError, retryAvailable, refresh } =
    useApiKeyFunReadings(load === 'ready' ? item?.key.trim() ?? '' : '', baseUrl);
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeApiKeyFunVault(setKeys);
    void initializeApiKeyFunVault().then(() => {
      if (active) setLoad('ready');
    }, () => {
      if (active) setLoad('failed');
    });
    return () => { active = false; unsubscribe(); };
  }, []);
  const refreshBusy = queryingUsage && !retryAvailable;
  const loading = <Loader2 className="spin" size={20} aria-label={t('common.loading')} />;
  const title = t('apiKeyFun.title');
  const manage = t('workspaceUi.openPlatform', { name: t('nav.apiRelay') });
  const status = load !== 'ready' ? t(load === 'failed' ? 'apiKeyFun.keyManager.vaultLoadFailed' : 'common.loading')
    : item ? maskKey(item.key) : t('workspaceUi.relayIntro');
  const canAdd = load === 'ready' && item && apiKeyFunModelCatalog.some(id => id.toLowerCase().includes('gpt'));
  const readings = [
    [t('apiKeyFun.usage.remaining'), usagePrimaryValue(usage, t('common.shared.quota.unlimited'))],
    [t('apiKeyFun.usage.used'), formatNumber(usage?.quotaUsed ?? usage?.totalCost, usage?.unit ?? '')],
    [t('apiKeyFun.usage.todayRequests'), formatNumber(usage?.todayRequests)],
  ];
  return (
    <div className="workspace-relay-hero">
      <div className="workspace-relay-main">
        <h2><img src={apiKeyFunIcon} alt="" width={24} height={24} />{title}</h2>
        <p role={load === 'failed' ? 'alert' : 'status'}>{status}</p>
        <div className="workspace-flight-actions">
          <button type="button" className="workspace-plain-btn workspace-launch" onClick={open}>
            {manage}<ArrowUpRight size={15} />
          </button>
          {canAdd && <button type="button" className="workspace-plain-btn"
            onClick={() => prefillRelayTarget('codex', item, baseUrl, apiKeyFunModelCatalog)}>
            {t('apiKeyFun.keyManager.addToCodex')}<ArrowUpRight size={15} />
          </button>}
          {item && load === 'ready' && <button type="button" className="workspace-plain-btn"
            disabled={refreshBusy} onClick={() => refresh()}>
            <RefreshCw size={14} className={refreshBusy ? 'spin' : ''} />
            {t(retryAvailable ? 'common.retry' : 'common.shared.refreshQuota')}
          </button>}
        </div>
      </div>
      {load === 'loading' ? loading
        : item && load === 'ready' ? (
          <div className="workspace-relay-data">
            {queryingUsage ? loading : queryError ? (
              <p role="alert">{t('workspaceUi.relayUsageError')}</p>
            ) : (
              <dl>{readings.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            )}
            {modelsError && <p role="alert">{t('workspaceUi.relayModelsError')}</p>}
          </div>
        ) : load === 'ready' && <p>{t('workspaceUi.relaySetup')}</p>}
    </div>
  );
}
