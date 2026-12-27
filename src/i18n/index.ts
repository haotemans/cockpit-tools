import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zhCnResources from '../locales/zh-CN.json';
import type { VersionJumpInfo } from '../types/updater';

const DEFAULT_LANGUAGE = 'zh-cn';
export const supportedLanguages = [DEFAULT_LANGUAGE];

let initPromise: Promise<void> | undefined;
let languageRequest = 0;

// 旧设置、升级通知和其他窗口仍可能传入历史语言代码。
export function normalizeLanguage(_lang: string): string {
  return DEFAULT_LANGUAGE;
}

function persistLanguage() {
  try {
    localStorage.setItem('app-language', DEFAULT_LANGUAGE);
  } catch {
    // 某些窗口没有可写的本地存储，仍可直接使用内置中文。
  }
}

export function initI18n(): Promise<void> {
  if (!initPromise) {
    if (typeof document !== 'undefined') document.documentElement.lang = DEFAULT_LANGUAGE;
    persistLanguage();
    initPromise = i18n.use(initReactI18next).init({
      resources: { [DEFAULT_LANGUAGE]: { translation: zhCnResources } },
      lng: DEFAULT_LANGUAGE,
      fallbackLng: DEFAULT_LANGUAGE,
      supportedLngs: supportedLanguages,
      lowerCaseLng: true,
      load: 'currentOnly',
      initImmediate: false,
      interpolation: { escapeValue: false },
    }).then(() => undefined);
  }
  return initPromise;
}

// 旧版升级通知可能携带其他语言，保留异步读取顺序，不触发语言切换事件。
export async function localizedVersionJump(read: Promise<VersionJumpInfo | null>) {
  const observed = languageRequest;
  const info = await read;
  if (info?.language && observed === languageRequest) {
    await syncLanguage(info.language);
  }
  return info;
}

export async function syncLanguage(source: string | Promise<string>): Promise<string | undefined> {
  const request = ++languageRequest;
  const lang = await source;
  if (request !== languageRequest || !lang.trim()) return;
  await initI18n();
  if (request !== languageRequest) return;
  if (i18n.language !== DEFAULT_LANGUAGE) {
    await i18n.changeLanguage(DEFAULT_LANGUAGE);
  }
  if (request !== languageRequest) return;
  persistLanguage();
  return DEFAULT_LANGUAGE;
}

export async function changeLanguage(lang: string): Promise<void> {
  await syncLanguage(lang);
}

export function getCurrentLanguage(): string {
  return DEFAULT_LANGUAGE;
}

export default i18n;
