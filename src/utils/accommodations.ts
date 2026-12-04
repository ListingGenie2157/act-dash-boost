import { supabase } from '@/integrations/supabase/client';

/**
 * Get the time multiplier for the current user's accommodations
 * Returns 1.0 for no accommodations, 1.5 for 50% extra time, 2.0 for 100% extra time
 */
export async function getTimeMultiplier(): Promise<number> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session?.user) {
      return 1.0; // Default to no accommodations if not authenticated
    }

    const { data: accommodation } = await supabase
      .from('accommodations')
      .select('time_multiplier')
      .eq('user_id', session.user.id)
      .maybeSingle();

    return normalizeMultiplier(accommodation?.time_multiplier);
  } catch (error) {
    console.error('Error fetching time multiplier:', error);
    return 1.0; // Default to no accommodations on error
  }
}

export type TimeMultiplier = 1 | 1.5 | 2;

/** Only standard, 1.5x and 2x exist. Anything else is treated as standard time (the server does the same). */
export function normalizeMultiplier(value: unknown): TimeMultiplier {
  const n = Number(value);
  return n === 1.5 || n === 2 ? n : 1;
}

/** Saves the student's extended time. Practice tests and Coach Mode timing use it from the next test on. */
export async function saveTimeMultiplier(multiplier: TimeMultiplier): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) throw new Error('Not signed in');
  const { error } = await supabase.from('accommodations').upsert(
    {
      user_id: session.user.id,
      time_multiplier: multiplier,
      accommodation_type: multiplier === 1.5 ? 'time_and_half' : multiplier === 2 ? 'double_time' : 'none',
    },
    { onConflict: 'user_id' },
  );
  if (error) throw error;
}

/**
 * Apply time multiplier to a base time in seconds
 */
export function applyTimeMultiplier(baseTimeSeconds: number, multiplier: number): number {
  return Math.round(baseTimeSeconds * multiplier);
}

/**
 * Get accommodation-adjusted time for the current user
 */
export async function getAccommodatedTime(baseTimeSeconds: number): Promise<number> {
  const multiplier = await getTimeMultiplier();
  return applyTimeMultiplier(baseTimeSeconds, multiplier);
}