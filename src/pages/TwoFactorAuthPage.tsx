import { useTranslation } from 'react-i18next';
import './TwoFactorAuthPage.css';
import { MfaVaultManager } from '../components/MfaVaultManager';
import { useDurableUiSetting } from '../hooks/useDurableUiSetting';
import { useMfaAccountDirectory } from '../hooks/useMfaAccountDirectory';

export function TwoFactorAuthPage() {
  const { t } = useTranslation();
  const directory = useMfaAccountDirectory();
  const privacy = useDurableUiSetting('agtools.privacy_mode_enabled') === '1';

  return (
    <main className="main-content two-factor-query-page" aria-label={t('twoFactorAuth.pageTitle')}>
      <MfaVaultManager directory={directory} privacy={privacy} />
    </main>
  );
}
