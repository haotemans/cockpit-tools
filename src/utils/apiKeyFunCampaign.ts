import type { Announcement, AnnouncementState } from '../types/announcement';

// Beijing time; the end is exclusive so November 11 is included in full.
export const APIKEY_FUN_CAMPAIGN = {
  id: 'apikey-fan-double11-2026',
  startsAt: '2026-11-01T00:00:00+08:00',
  expiresAt: '2026-11-12T00:00:00+08:00',
  url: 'https://apikey.fan/activities/double11-2026?aff=COCKPIT',
} as const;

const startsAt = Date.parse(APIKEY_FUN_CAMPAIGN.startsAt);
const expiresAt = Date.parse(APIKEY_FUN_CAMPAIGN.expiresAt);

export function isApiKeyFunCampaignActive(now = Date.now()): boolean {
  return now >= startsAt && now < expiresAt;
}

export function getApiKeyFunCampaignRefreshDelay(now = Date.now()): number {
  const nextBoundary = now < startsAt ? startsAt : now < expiresAt ? expiresAt : Infinity;
  // Recheck clock changes without network requests; also wake at the exact boundary.
  return Math.min(60_000, nextBoundary - now);
}

function isPromotion(item: Announcement): boolean {
  if (item.id === APIKEY_FUN_CAMPAIGN.id || ['ad', 'promotion', 'promo'].includes(item.type)) return true;
  const action = item.action;
  if (action?.type === 'tab') return action.target === 'api-relay';
  return action?.type === 'url' && /^https?:\/\/(?:[\w-]+\.)*apikey\.(?:fan|fun)(?:[/?#]|$)/i.test(action.target);
}

// 远端公告和旧缓存可能同时包含活动和正常更新。只把可见公告交给未读和已读逻辑。
export function withoutPromotions(state: AnnouncementState): AnnouncementState {
  const announcements = state.announcements.filter(item => !isPromotion(item));
  const visible = new Set(announcements.map(item => item.id));
  return {
    announcements,
    unreadIds: state.unreadIds.filter(id => visible.has(id)),
    popupAnnouncement: state.popupAnnouncement && visible.has(state.popupAnnouncement.id)
      ? state.popupAnnouncement : null,
  };
}
