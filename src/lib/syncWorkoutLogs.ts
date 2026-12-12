import { supabase } from './supabase';
import {
  db,
  type ExerciseCategory,
  type LocalWorkoutLog,
} from '../db/fitquestDb';

interface RemoteWorkoutLogRow {
  id: string;
  user_id: string;
  exercise_name: string;
  category: ExerciseCategory;
  volume_or_duration: number | string;
  weight?: number | string | null;
  reps?: number | null;
  distance_km?: number | string | null;
  is_pr?: boolean | null;
  damage_dealt?: number | null;
  xp_earned?: number | null;
  created_at: string;
}

export async function pullRemoteWorkoutLogs(userId: string): Promise<void> {
  if (!userId || !navigator.onLine) return;

  const { data, error } = await supabase
    .from('workout_logs')
    .select(
      'id, user_id, exercise_name, category, volume_or_duration, weight, reps, distance_km, is_pr, damage_dealt, xp_earned, created_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error || !data) return;

  const existingLogs = await db.workoutLogs.where('user_id').equals(userId).toArray();

  const byRemoteId = new Map<string, LocalWorkoutLog>();
  const byFallbackKey = new Map<string, LocalWorkoutLog>();

  for (const row of existingLogs) {
    if (row.remote_id) {
      byRemoteId.set(row.remote_id, row);
    }
    const fallbackKey = `${row.created_at}|${row.exercise_name.trim().toLowerCase()}|${Number(row.volume_or_duration)}`;
    byFallbackKey.set(fallbackKey, row);
  }

  for (const remote of data as RemoteWorkoutLogRow[]) {
    const fallbackKey = `${remote.created_at}|${remote.exercise_name.trim().toLowerCase()}|${Number(remote.volume_or_duration)}`;
    const matched = byRemoteId.get(remote.id) ?? byFallbackKey.get(fallbackKey);

    const normalized: Omit<LocalWorkoutLog, 'local_id'> = {
      remote_id: remote.id,
      user_id: remote.user_id,
      exercise_name: remote.exercise_name,
      category: remote.category,
      volume_or_duration: Number(remote.volume_or_duration) || 0,
      weight:
        remote.weight === null || remote.weight === undefined
          ? null
          : Number(remote.weight),
      reps: remote.reps ?? null,
      distance_km: Number(remote.distance_km) || 0,
      is_pr: Boolean(remote.is_pr),
      damage_dealt: Number(remote.damage_dealt) || 0,
      xp_earned: Number(remote.xp_earned) || 0,
      created_at: remote.created_at,
      synced: 1,
    };

    if (matched?.local_id !== undefined) {
      await db.workoutLogs.update(matched.local_id, normalized);
    } else {
      await db.workoutLogs.add(normalized);
    }
  }
}