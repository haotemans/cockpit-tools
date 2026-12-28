import type { Announcement, AnnouncementState } from '../types/announcement';

function isPromotion(item: Announcement): boolean {
  if (item.id === 'apikey-fan-double11-2026' || ['ad', 'promotion', 'promo'].includes(item.type)) return true;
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
