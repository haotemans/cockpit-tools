import assert from 'node:assert/strict';
import test from 'node:test';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { deferred } from '../../tests/helpers/reactHookHarness';
import type { AnnouncementState } from '../types/announcement';
import { useAnnouncementStore as store } from './useAnnouncementStore';

function feed(...ids: string[]): AnnouncementState {
  const announcements = ids.map(id => ({
    id, type: 'info', priority: 1, title: id, summary: '', content: id,
    createdAt: '2026-01-01', popup: true, targetVersions: '*',
  }));
  return { announcements, unreadIds: ids, popupAnnouncement: announcements[0] ?? null };
}

test.beforeEach(() => {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  store.setState({ ...store.getInitialState(), state: feed('first', 'second') });
});
test.afterEach(() => {
  clearMocks();
  Reflect.deleteProperty(globalThis, 'window');
});

test('campaigns from the cache and remote feed stay out of the announcement list and unread count', async () => {
  const items = feed('apikey-fan-double11-2026', 'registration', 'banner', 'relay', 'update');
  items.announcements[1].action = { type: 'url', target: 'https://apikey.fan/activities/', label: '活动' };
  items.announcements[2].type = 'promotion';
  items.announcements[3].action = { type: 'tab', target: 'api-relay', label: '推广' };
  items.announcements[4].action = { type: 'url', target: 'https://example.test/releases', label: '更新日志' };
  mockIPC(command => {
    if (command === 'announcement_get_state' || command === 'announcement_force_refresh') return items;
    throw new Error(command);
  });
  for (const force of [false, true]) {
    const result = await store.getState().fetchState(force);
    assert.deepEqual(result.announcements.map(item => item.id), ['update']);
    assert.deepEqual(result.unreadIds, ['update']);
    assert.equal(result.popupAnnouncement, null);
  }
});

test('an older fetch cannot bring back a just-read popup or discard newly delivered announcements', async () => {
  const read = deferred<AnnouncementState>();
  const write = deferred<void>();
  let writes = 0;
  mockIPC(command => {
    if (command === 'announcement_get_state') return read.promise;
    if (command === 'announcement_mark_as_read') { writes++; return write.promise; }
    throw new Error(command);
  });
  const reading = store.getState().fetchState();
  const marking = store.getState().markAsRead('first');
  assert.equal(store.getState().markAsRead('first'), marking);
  assert.deepEqual(store.getState().state.unreadIds, ['first', 'second']);
  write.resolve();
  await marking;
  assert.equal(writes, 1);
  assert.equal(store.getState().state.popupAnnouncement?.id, 'second');
  const snapshot = Object.freeze(feed('first', 'second', 'third'));
  read.resolve(snapshot);
  await reading;
  assert.deepEqual(store.getState().state.unreadIds, ['second', 'third']);
  assert.equal(store.getState().state.popupAnnouncement?.id, 'second');
});

test('mark and refresh errors keep saved content and unread ids and allow retry', async () => {
  mockIPC(() => { throw new Error('offline'); });
  await store.getState().markAllAsRead();
  assert.equal(store.getState().markingAll, false);
  assert.equal(store.getState().error, 'offline');
  assert.deepEqual(store.getState().state.unreadIds, ['first', 'second']);
  const result = await store.getState().fetchState(true);
  assert.equal(result.announcements.length, 2);
  assert.equal(store.getState().loading, false);
  mockIPC(() => null);
  await store.getState().markAllAsRead();
  assert.deepEqual(store.getState().state.unreadIds, []);
  assert.equal(store.getState().state.popupAnnouncement, null);
  assert.equal(store.getState().error, null);
});

test('a slow mark-all cannot acknowledge an unseen item and an older refresh cannot replace a newer one', async () => {
  const write = deferred<void>();
  const stale = deferred<AnnouncementState>();
  let submitted: unknown;
  mockIPC((command, params) => {
    if (command === 'announcement_mark_all_as_read') {
      submitted = params;
      return write.promise;
    }
    if (command === 'announcement_get_state') return stale.promise;
    if (command === 'announcement_force_refresh') return feed('first', 'second', 'third');
    throw new Error(command);
  });
  const marking = store.getState().markAllAsRead();
  const old = store.getState().fetchState();
  await store.getState().fetchState(true);
  stale.reject(new Error('old'));
  await old;
  write.resolve();
  await marking;
  assert.deepEqual(submitted, { ids: ['first', 'second'] });
  assert.deepEqual(store.getState().state.unreadIds, ['third']);
  assert.equal(store.getState().state.announcements.length, 3);
  assert.equal(store.getState().error, null);
});
