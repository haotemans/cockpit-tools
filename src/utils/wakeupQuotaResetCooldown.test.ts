import assert from 'node:assert/strict';
import test from 'node:test';
import zh from '../locales/zh-CN.json';
import { normalizeQuotaResetCooldownMinutes, isValidQuotaResetCooldownMinutes } from './wakeupQuotaResetCooldown';

test('ordinary quota reset cooldown retains valid i32 minutes and defaults old or invalid values to ten', () => {
  for (const value of [10, 11, 60, 2147483647]) {
    assert.equal(isValidQuotaResetCooldownMinutes(value), true);
    assert.equal(normalizeQuotaResetCooldownMinutes(value), value);
  }
  for (const value of [undefined, null, '60', '', -1, 0, 9, 10.5, 2147483648, Infinity, NaN]) {
    assert.equal(isValidQuotaResetCooldownMinutes(value), false);
    assert.equal(normalizeQuotaResetCooldownMinutes(value), 10);
  }
});

test('Chinese cooldown labels include validation and saved summary placeholders', () => {
  const { wakeup } = zh;
  assert.ok(wakeup.form.quotaResetCooldownLabel);
  assert.match(wakeup.form.quotaResetCooldownHint, /\{\{min\}\}/);
  assert.match(wakeup.form.quotaResetCooldownInvalid, /\{\{min\}\}.*\{\{max\}\}/);
  assert.match(wakeup.format.quotaResetCooldown, /\{\{minutes\}\}/);
});
