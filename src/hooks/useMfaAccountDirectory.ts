import { useMemo } from 'react';
import { useAccountStore } from '../stores/useAccountStore';
import { useClaudeAccountStore } from '../stores/useClaudeAccountStore';
import { useCodexAccountStore } from '../stores/useCodexAccountStore';
import { useCursorAccountStore } from '../stores/useCursorAccountStore';
import { useGeminiAccountStore } from '../stores/useGeminiAccountStore';
import { useGitHubCopilotAccountStore } from '../stores/useGitHubCopilotAccountStore';
import { isClaudeProviderApiKeyAccount } from '../types/claude';
import { isCodexAgentIdentityAccount, isCodexApiKeyAccount } from '../types/codex';
import { buildMfaDirectory, type MfaAccountOption } from '../utils/mfaAccounts';

export function useMfaAccountDirectory() {
  const codex = useCodexAccountStore(s => s.accounts);
  const currentCodex = useCodexAccountStore(s => s.currentAccount);
  const google = useAccountStore(s => s.accounts);
  const currentGoogle = useAccountStore(s => s.currentAccountsByTarget);
  const gemini = useGeminiAccountStore(s => s.accounts);
  const geminiId = useGeminiAccountStore(s => s.currentAccountId);
  const claude = useClaudeAccountStore(s => s.accounts);
  const claudeId = useClaudeAccountStore(s => s.currentAccountId);
  const github = useGitHubCopilotAccountStore(s => s.accounts);
  const githubId = useGitHubCopilotAccountStore(s => s.currentAccountId);
  const cursor = useCursorAccountStore(s => s.accounts);
  const cursorId = useCursorAccountStore(s => s.currentAccountId);

  return useMemo(() => {
    const entries: MfaAccountOption[] = [];
    for (const item of currentCodex ? [currentCodex, ...codex] : codex) {
      if (isCodexApiKeyAccount(item) || isCodexAgentIdentityAccount(item)) continue;
      entries.push({ provider: 'OpenAI', account: item.email, current: currentCodex?.id === item.id });
    }
    for (const account of Object.values(currentGoogle)) {
      if (account) entries.push({ provider: 'Google', account: account.email, current: true });
    }
    for (const item of google) entries.push({ provider: 'Google', account: item.email, current: false });
    for (const item of gemini) entries.push({ provider: 'Google', account: item.email, current: geminiId === item.id });
    for (const item of claude) {
      if (!isClaudeProviderApiKeyAccount(item)) {
        entries.push({ provider: 'Claude', account: item.email, current: claudeId === item.id });
      }
    }
    for (const item of github) {
      entries.push({ provider: 'GitHub', account: item.github_email || item.github_login,
        alias: item.github_login, current: githubId === item.id });
    }
    for (const item of cursor) entries.push({ provider: 'Cursor', account: item.email, current: cursorId === item.id });
    return buildMfaDirectory(entries);
  }, [codex, currentCodex, google, currentGoogle, gemini, geminiId, claude, claudeId, github, githubId, cursor, cursorId]);
}
