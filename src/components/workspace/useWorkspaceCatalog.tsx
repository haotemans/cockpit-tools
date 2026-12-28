import { useMemo } from 'react';
import { LOCAL_ENVIRONMENT_ID, useRemoteEnvironmentStore } from '../../stores/useRemoteEnvironmentStore';
import { renderPlatformIcon } from '../../utils/platformMeta';
import { useSideNavEntries, type SideNavEntry } from '../layout/useSideNavEntries';
import { useWorkspace, useWorkspacePins } from './WorkspaceProvider';
import { type WorkspaceDestinationId, moveWorkspacePin, workspaceCatalog } from './workspaceNavigation';

export type WorkspacePlatform = ReturnType<typeof workspaceCatalog>[number];

export type WorkspaceDestination = WorkspacePlatform;

export function WorkspaceIcon({ platform, size = 18 }: { platform: WorkspaceDestination; size?: number }) {
  const child = platform.entry.childIcon;
  return child?.iconKind === 'custom' && child.iconCustomDataUrl
    ? <img src={child.iconCustomDataUrl} alt="" width={size} height={size} />
    : renderPlatformIcon(child?.iconPlatformId ?? platform.id, size);
}

export function useWorkspaceCatalog() {
  const { save } = useWorkspace();
  const remote = useRemoteEnvironmentStore(state => state.activeEnvironmentId !== LOCAL_ENVIRONMENT_ID);
  const { catalogEntries, sidebarMenuEntries, moreMenuEntries, pins } = useSideNavEntries();
  const { pinKey, togglePin } = useWorkspacePins(pins);
  const catalog = useMemo(() => workspaceCatalog(catalogEntries), [catalogEntries]);
  const byEntry = new Map<SideNavEntry, WorkspaceDestination>(catalog.map(item => [item.entry, item]));
  const destinations = (entries: SideNavEntry[]) => entries.flatMap(entry => byEntry.get(entry) ?? []);
  const favorites = destinations(sidebarMenuEntries);
  const remaining = destinations(moreMenuEntries);
  const movePin = (id: WorkspaceDestinationId, adjacentId: WorkspaceDestinationId) => {
    const next = moveWorkspacePin(pins, id, adjacentId);
    save(pinKey, JSON.stringify(next));
  };
  return {
    catalog, pinned: favorites, others: remaining, togglePin, movePin, remote, favorites, remaining,
  };
}
