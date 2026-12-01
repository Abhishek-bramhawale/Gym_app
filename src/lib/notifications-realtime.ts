import type { QueryClient } from '@tanstack/react-query';
import type { RealtimeChannel } from '@supabase/supabase-js';

import { notificationKeys } from '@/lib/queries/notifications';
import { supabase } from '@/lib/supabase';

let channel: RealtimeChannel | null = null;
let attachedClient: QueryClient | null = null;

/** Single shared Realtime subscription for the notifications badge/list. */
export function ensureNotificationsRealtime(queryClient: QueryClient) {
  attachedClient = queryClient;

  if (channel) return;

  channel = supabase
    .channel('notifications-badge')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'notifications' },
      () => {
        void attachedClient?.invalidateQueries({ queryKey: notificationKeys.all });
      }
    )
    .subscribe();
}
