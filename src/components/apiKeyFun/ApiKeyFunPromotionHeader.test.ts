import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadHookModule } from '../../../tests/helpers/reactHookHarness';

test('the relay header keeps its page controls without a registration or campaign banner', (t) => {
  const view = loadHookModule(new URL('./ApiKeyFunPromotionHeader.tsx', import.meta.url), {
    'react-i18next': { useTranslation: () => ({ t: (key: string) => key }) },
    '../../assets/icons/apikey-fun.png': { default: 'fixture.png' },
    '../../hooks/useApiKeyFunCampaign': { useApiKeyFunCampaign: () => true },
  });
  t.after(view.unmount);
  const html = renderToStaticMarkup(createElement(view.exports.ApiKeyFunPromotionHeader, null,
    createElement('button', null, '固定')));
  assert.match(html, /apiKeyFun\.title/);
  assert.ok(html.includes('<button>固定</button>'));
  assert.doesNotMatch(html, /apiKeyFun\.(campaign|partner|register|description|viewNow)|apikey-fun-register-btn/);
});
