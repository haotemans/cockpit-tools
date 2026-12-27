import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import apiKeyFunIcon from '../../assets/icons/apikey-fun.png';

export function ApiKeyFunPromotionHeader({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <header className="apikey-fun-header-brand">
      <div className="apikey-fun-brand-main">
        <img src={apiKeyFunIcon} alt="" className="apikey-fun-brand-logo" />
        <div className="apikey-fun-brand-text">
          <h1>{t('apiKeyFun.title')}</h1>
        </div>
      </div>
      <div className="apikey-fun-brand-actions">{children}</div>
    </header>
  );
}
