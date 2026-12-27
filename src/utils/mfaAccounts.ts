import { splitMfaAccountName } from './mfaVault';

const providers = {
  OpenAI: ['openai', 'chatgpt', 'codex', 'openai.com', 'chatgpt.com'],
  Google: ['google', 'gmail', 'gemini', 'antigravity', 'google.com'],
  GitHub: ['github', 'github.com', 'githubcopilot'],
  Claude: ['claude', 'anthropic', 'claude.ai', 'claudecode'],
  Microsoft: ['microsoft', 'outlook', 'microsoft.com'],
  Cursor: ['cursor', 'cursor.com'],
  GitLab: ['gitlab', 'gitlab.com'],
  Discord: ['discord', 'discord.com'],
} as const;
export type MfaProvider = keyof typeof providers;
export type MfaAccountOption = {
  provider: MfaProvider;
  account: string;
  current: boolean;
  alias?: string;
};

const aliases = new Map<string, MfaProvider>();
for (const name of Object.keys(providers) as MfaProvider[]) {
  for (const alias of providers[name]) aliases.set(alias, name);
}

const normalize = (value: string) => value.trim().toLowerCase();
const providerFor = (issuer: string) => aliases.get(normalize(issuer).replace(/[\s_-]/g, ''));

// Index only display names already present in the workspace. This never changes a vault entry.
export function buildMfaDirectory(accounts: readonly MfaAccountOption[]) {
  const unique = new Map<string, MfaAccountOption>();
  for (const item of accounts) {
    const account = item.account?.trim();
    if (!account) continue;
    const key = item.provider + ':' + normalize(account);
    const existing = unique.get(key);
    unique.set(key, {
      provider: item.provider, account, alias: item.alias || existing?.alias,
      current: Boolean(item.current || existing?.current),
    });
  }
  const options = [...unique.values()].sort((a, b) =>
    Number(b.current) - Number(a.current) || a.provider.localeCompare(b.provider) || a.account.localeCompare(b.account));
  const byName = new Map<string, Map<MfaProvider, boolean>>();
  for (const { provider, account, current, alias } of options) {
    for (const name of [account, alias]) {
      if (!name?.trim()) continue;
      const key = normalize(name);
      const matches = byName.get(key) ?? new Map<MfaProvider, boolean>();
      matches.set(provider, current || matches.get(provider) === true);
      byName.set(key, matches);
    }
  }
  return { options, byName };
}

export function describeMfaAccount(raw: string, directory: ReturnType<typeof buildMfaDirectory>) {
  const { issuer, account } = splitMfaAccountName(raw.replace('：', ':'));
  const matches = directory.byName.get(normalize(account));
  // A single email can be a login on several services. Never choose one by its email domain.
  const inference = !issuer && account.includes('@') && matches?.size === 1
    ? matches.keys().next().value : undefined;
  const provider = providerFor(issuer || account) ?? inference;
  const title = provider ?? issuer;
  const current = provider != null && matches?.get(provider) === true;
  const search = [raw, title, ...(provider ? providers[provider] : [])].join(' ').toLowerCase();
  return { account, provider, title, current, inferred: Boolean(inference), search };
}
