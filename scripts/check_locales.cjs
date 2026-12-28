#!/usr/bin/env node

// 桌面端和命令行共用简体中文资源。构建只检查实际发布的文案。
const fs = require('node:fs');
const path = require('node:path');
const {
  collectRequiredTranslationReferences, collectBackendTranslationReferences, findMissingTranslationReferences,
} = require('./locale_references.cjs');

const LOCALE_FILE = 'src/locales/zh-CN.json';
const PLATFORM_COMMON_NAMESPACES = ['codex', 'githubCopilot', 'windsurf', 'kiro'];
const MIN_PLATFORM_DUPLICATE_COUNT = 2;

function getLeafStringMap(obj, prefix = '') {
  const valueMap = new Map();

  if (!obj || typeof obj !== 'object') {
    return valueMap;
  }

  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;

    if (typeof value === 'string') {
      valueMap.set(fullKey, value);
      continue;
    }

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const nestedMap = getLeafStringMap(value, fullKey);
      nestedMap.forEach((nestedValue, nestedKey) => valueMap.set(nestedKey, nestedValue));
    }
  }

  return valueMap;
}

function detectPlatformCommonDuplication(valueMap) {
  const suffixMap = new Map();

  for (const [key, value] of valueMap.entries()) {
    if (typeof value !== 'string') continue;

    const [root, ...rest] = key.split('.');
    if (!PLATFORM_COMMON_NAMESPACES.includes(root) || rest.length === 0) continue;

    const suffix = rest.join('.');
    if (!suffixMap.has(suffix)) suffixMap.set(suffix, []);
    suffixMap.get(suffix).push({ root, key, value });
  }

  const issues = [];

  for (const [suffix, entries] of suffixMap.entries()) {
    if (entries.length < MIN_PLATFORM_DUPLICATE_COUNT) continue;

    const byValue = new Map();
    for (const entry of entries) {
      const bucket = byValue.get(entry.value) || [];
      bucket.push(entry);
      byValue.set(entry.value, bucket);
    }

    for (const [value, sameValueEntries] of byValue.entries()) {
      if (sameValueEntries.length < MIN_PLATFORM_DUPLICATE_COUNT) continue;

      const roots = [...new Set(sameValueEntries.map(item => item.root))];
      if (roots.length < MIN_PLATFORM_DUPLICATE_COUNT) continue;

      const existingCommonKey = `common.${suffix}`;
      const existingCommonValue = valueMap.get(existingCommonKey);
      const suggestedCommonKey = existingCommonValue === value
        ? existingCommonKey
        : `common.shared.${suffix}`;

      issues.push({
        suffix,
        value,
        keys: sameValueEntries.map(item => item.key).sort(),
        roots: roots.sort(),
        suggestedCommonKey,
        existingCommonKey: existingCommonValue === value ? existingCommonKey : undefined,
      });
    }
  }

  issues.sort((a, b) => {
    if (b.roots.length !== a.roots.length) return b.roots.length - a.roots.length;
    return a.suffix.localeCompare(b.suffix);
  });

  return issues;
}

function checkChineseResources(root) {
  const resources = JSON.parse(fs.readFileSync(path.join(root, LOCALE_FILE), 'utf8'));
  const strings = getLeafStringMap(resources);
  if (!strings.size) throw new Error(LOCALE_FILE + ' 中没有可用的简体中文文案');
  const references = [
    ...collectRequiredTranslationReferences(path.join(root, 'src'), true),
    ...collectBackendTranslationReferences(root),
  ];
  return {
    count: strings.size,
    references: references.length,
    missing: findMissingTranslationReferences(references, resources),
    duplicates: detectPlatformCommonDuplication(strings),
  };
}

function main() {
  const root = path.join(__dirname, '..');
  const { count, references, missing, duplicates } = checkChineseResources(root);
  const summary = `${LOCALE_FILE} 共 ${count} 条简体中文文案，检查了 ${references} 处源码引用。`;
  console.log(summary);
  const issues = missing.map(({ file, line, key }) =>
    `${path.relative(root, file)}:${line} 缺少简体中文文案 ${key}`);
  for (const issue of issues) console.error(issue);
  const suggestions = duplicates.map(({ keys, suggestedCommonKey }) =>
    `${keys.join(', ')} 可共用 ${suggestedCommonKey}`);
  for (const suggestion of suggestions) console.warn(suggestion);

  fs.writeFileSync(path.join(root, 'locale-check-report.md'), [
    '# 简体中文文案检查', '', summary, '',
    `## 缺失或为空的引用（${issues.length}）`, '', ...issues.map(issue => '- ' + issue), '',
    `## 平台重复文案（${suggestions.length}）`, '', ...suggestions.map(item => '- ' + item), '',
  ].join('\n'));
  if (issues.length || (duplicates.length && process.env.LOCALE_FAIL_ON_PLATFORM_COMMON_DUP === '1')) {
    process.exitCode = 1;
  } else {
    console.log('简体中文文案检查通过。');
  }
}

if (require.main === module) main();

module.exports = { checkChineseResources };
