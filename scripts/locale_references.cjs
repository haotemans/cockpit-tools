// 比对实际源码引用，包含使用默认文案的调用。
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const i18next = require('i18next');

function requiredTranslationReferences(source, filename, includeFallbacks = false) {
  const ast = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  const references = [];
  function literalKeys(node) {
    if (!node) return [];
    if (ts.isStringLiteralLike(node)) return node.text.includes('.') ? [node.text] : [];
    if (ts.isConditionalExpression(node)) return [...literalKeys(node.whenTrue), ...literalKeys(node.whenFalse)];
    if (ts.isParenthesizedExpression(node)) return literalKeys(node.expression);
    return [];
  }
  function visit(node) {
    if (ts.isCallExpression(node) && ['t', 'i18n.t', 'i18next.t'].includes(node.expression.getText(ast))) {
      const options = node.arguments[1];
      const hasDefault = options && (ts.isStringLiteralLike(options) ||
        (ts.isObjectLiteralExpression(options) && options.properties.some(property => property.name?.text === 'defaultValue')));
      if (!hasDefault || includeFallbacks) {
        for (const key of literalKeys(node.arguments[0])) references.push({
          key, file: filename, line: ast.getLineAndCharacterOfPosition(node.getStart()).line + 1,
          ...(hasDefault ? { hasDefault: true } : {}),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return references;
}

function collectRequiredTranslationReferences(root, includeFallbacks = false) {
  const result = [];
  function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filename = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(filename);
      else if (/\.tsx?$/.test(filename) && !/\.(test|spec)\.tsx?$/.test(filename)) {
        result.push(...requiredTranslationReferences(fs.readFileSync(filename, 'utf8'), filename, includeFallbacks));
      }
    }
  }
  walk(root);
  return result;
}

function findMissingTranslationReferences(references, resources) {
  const i18n = i18next.createInstance();
  i18n.init({
    resources: { 'zh-cn': { translation: resources } },
    lng: 'zh-cn',
    fallbackLng: false,
    initImmediate: false,
  });
  return references.filter(({ key }) => {
    const value = i18n.getResource('zh-cn', 'translation', key);
    return typeof value !== 'string' || !value.trim();
  });
}

// Stable backend error/message codes are translated dynamically at the UI boundary.
// Only complete literal keys count; format!("...summary.{}") is not a literal key.
function backendTranslationReferences(source, filename) {
  const result = [];
  const calls = /\bi18n::translate\(\s*[^,;]+,\s*"([\w.-]+)"/g;
  for (const match of source.matchAll(calls)) {
    result.push({ key: match[1], file: filename, line: source.slice(0, match.index).split('\n').length });
  }
  const pattern = /"((?:codex\.(?:builtinPolicy|deviceIdentity|proxyQuality|localContentPrivacy|gatewayUsage|network|tokenMeter|modelQuarantine)|pelican\.error)\.[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)(?="|:\s)/g;
  for (const match of source.matchAll(pattern)) {
    result.push({ key: match[1], file: filename, line: source.slice(0, match.index).split('\n').length });
  }
  return result;
}

function collectBackendTranslationReferences(root) {
  const directory = path.join(root, 'src-tauri/src');
  const references = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const filename = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(filename);
      else if (entry.name.endsWith('.rs')) references.push(...backendTranslationReferences(fs.readFileSync(filename, 'utf8'), filename));
    }
  }
  walk(directory);
  walk(path.join(root, 'crates/cockpit-core/src'));
  const meterPath = path.join(directory, 'modules/codex_app_token_rates.js');
  if (fs.existsSync(meterPath)) {
    for (const match of fs.readFileSync(meterPath, 'utf8').matchAll(/text\('([A-Za-z0-9_]+)'\)/g)) {
      references.push({ key: `codex.tokenMeter.${match[1]}`, file: meterPath, line: 1 });
    }
  }
  return references;
}

module.exports = { requiredTranslationReferences, collectRequiredTranslationReferences, findMissingTranslationReferences,
  backendTranslationReferences, collectBackendTranslationReferences };
