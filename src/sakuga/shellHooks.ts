import { useMemo } from "react";
import type { AppViewsContext } from "../components/layout/appViews/context";
import type { KazeApp } from "../hooks/app/useKazeApp";
import type { FlowProps } from "./SideColumn";
import type { QueueActions } from "./player/UpNext";
import type { NotificationsApi } from "./chrome/NotificationsPopover";

/** Flow, Up Next and notification actions, shared by the desktop and phone Sakuga shells. */
export function useFlowProps(k: KazeApp): FlowProps {
  const c = k.viewContext as AppViewsContext;
  const active = !!k.homeOverview?.flow_session?.is_active;
  const onToggleFlow = k.handleDeckFlow;
  return useMemo(() => ({
    value: c.flowSteering, onChange: c.handleFlowSteeringChange, active, pending: c.flowPendingAction !== null, onToggleFlow,
  }), [c.flowSteering, c.handleFlowSteeringChange, active, c.flowPendingAction, onToggleFlow]);
}

export function useQueueActions(c: AppViewsContext): QueueActions {
  return useMemo(() => ({ onPlayIndex: c.handlePlayQueueIndex, onRemove: c.handleDequeueTrack, onClear: c.handleClearQueue }),
    [c.handlePlayQueueIndex, c.handleDequeueTrack, c.handleClearQueue]);
}

export function useNotificationsApi(c: AppViewsContext, unread: number): NotificationsApi {
  return useMemo(() => ({
    items: c.notifications, unread, markRead: c.markNotificationAsRead, markAll: c.markAllNotificationsAsRead,
    clearAll: c.clearAllNotifications, remove: c.deleteNotification,
  }), [c.notifications, unread, c.markNotificationAsRead, c.markAllNotificationsAsRead, c.clearAllNotifications, c.deleteNotification]);
}

