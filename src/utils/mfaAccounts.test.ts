import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMfaDirectory, describeMfaAccount } from './mfaAccounts';

test('MFA account directory deduplicates case variants and keeps current state', () => {
  const directory = buildMfaDirectory([
    { provider: 'OpenAI', account: 'Alice@example.com', current: false },
    { provider: 'OpenAI', account: 'alice@example.com', current: true, alias: 'alice' },
    { provider: 'GitHub', account: 'octocat', current: false, alias: 'octocat' },
  ]);

  assert.equal(directory.options.length, 2);
  assert.deepEqual(directory.options[0], {
    provider: 'OpenAI', account: 'alice@example.com', alias: 'alice', current: true,
  });
  assert.equal(directory.byName.get('alice')?.get('OpenAI'), true);
});

test('MFA account descriptions infer a provider only for a unique matching account', () => {
  const unique = buildMfaDirectory([
    { provider: 'OpenAI', account: 'alice@example.com', current: true },
  ]);
  const inferred = describeMfaAccount('alice@example.com', unique);
  assert.equal(inferred.provider, 'OpenAI');
  assert.equal(inferred.title, 'OpenAI');
  assert.equal(inferred.current, true);
  assert.equal(inferred.inferred, true);
  assert.match(inferred.search, /openai/);

  const ambiguous = buildMfaDirectory([
    { provider: 'OpenAI', account: 'same@example.com', current: true },
    { provider: 'Google', account: 'same@example.com', current: false },
  ]);
  const unresolved = describeMfaAccount('same@example.com', ambiguous);
  assert.equal(unresolved.provider, undefined);
  assert.equal(unresolved.title, '');
  assert.equal(unresolved.inferred, false);
});

test('MFA account descriptions recognize issuer aliases and retain searchable labels', () => {
  const directory = buildMfaDirectory([]);
  const profile = describeMfaAccount('GitHub Copilot:octocat', directory);
  assert.equal(profile.provider, 'GitHub');
  assert.equal(profile.title, 'GitHub');
  assert.equal(profile.account, 'octocat');
  assert.match(profile.search, /githubcopilot/);
});
