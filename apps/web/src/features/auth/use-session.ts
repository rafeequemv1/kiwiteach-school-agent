import type { Session } from '@supabase/auth-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { auth } from '../../lib/auth';

/** The current session: undefined while it loads, null when signed out. */
export function useSession(): Session | null | undefined {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    let userId: string | undefined;
    // Fires once straight away with the stored session, then on every change.
    const { data } = auth().onAuthStateChange((_event, next) => {
      // Never show one person's cached data to the next person on this device.
      if (next?.user.id !== userId) queryClient.clear();
      userId = next?.user.id;
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return session;
}
