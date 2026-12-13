import { db, type ExerciseCategory, type LocalExercisePreset } from '../db/fitquestDb';
import { supabase } from './supabase';

export const DEFAULT_CATEGORY_PRESETS: Record<
  ExerciseCategory,
  {
    name: string;
    weightOrIntensity: number;
    repsOrMinutes: number;
    distanceKm: number;
  }[]
> = {
  upper: [
    { name: 'Bench Press', weightOrIntensity: 135, repsOrMinutes: 10, distanceKm: 0 },
    { name: 'Overhead Press', weightOrIntensity: 95, repsOrMinutes: 8, distanceKm: 0 },
    { name: 'Barbell Row', weightOrIntensity: 115, repsOrMinutes: 10, distanceKm: 0 },
    { name: 'Push-Ups', weightOrIntensity: 1, repsOrMinutes: 20, distanceKm: 0 },
  ],
  lower: [
    { name: 'Back Squat', weightOrIntensity: 185, repsOrMinutes: 8, distanceKm: 0 },
    { name: 'Romanian Deadlift', weightOrIntensity: 155, repsOrMinutes: 10, distanceKm: 0 },
    { name: 'Walking Lunges', weightOrIntensity: 40, repsOrMinutes: 16, distanceKm: 0.2 },
    { name: 'Box Jumps', weightOrIntensity: 1, repsOrMinutes: 15, distanceKm: 0 },
  ],
  cardio: [
    { name: 'Outdoor Run', weightOrIntensity: 7, repsOrMinutes: 30, distanceKm: 5 },
    { name: 'Cycling', weightOrIntensity: 6, repsOrMinutes: 45, distanceKm: 15 },
    { name: 'Swimming', weightOrIntensity: 7, repsOrMinutes: 30, distanceKm: 1.5 },
    { name: 'Rowing', weightOrIntensity: 7, repsOrMinutes: 20, distanceKm: 4.5 },
  ],
  full_body: [
    { name: 'Deadlift', weightOrIntensity: 225, repsOrMinutes: 5, distanceKm: 0 },
    { name: 'Kettlebell Swings', weightOrIntensity: 53, repsOrMinutes: 20, distanceKm: 0 },
    { name: 'Thrusters', weightOrIntensity: 95, repsOrMinutes: 10, distanceKm: 0 },
    { name: 'Farmers Carry', weightOrIntensity: 70, repsOrMinutes: 2, distanceKm: 0.1 },
  ],
  core_mobility: [
    { name: 'Plank Hold', weightOrIntensity: 1, repsOrMinutes: 3, distanceKm: 0 },
    { name: 'Yoga Flow', weightOrIntensity: 4, repsOrMinutes: 25, distanceKm: 0 },
    { name: 'Hanging Leg Raises', weightOrIntensity: 1, repsOrMinutes: 12, distanceKm: 0 },
    { name: 'Mobility Stretch', weightOrIntensity: 3, repsOrMinutes: 15, distanceKm: 0 },
  ],
};

interface RemoteExercisePresetRow {
  id: string;
  user_id: string;
  exercise_name: string;
  category: ExerciseCategory;
  weight_or_intensity: number | string;
  reps_or_minutes: number | string;
  distance_km: number | string;
  last_used_at: string;
  created_at: string;
}

export async function getCategoryPresets(
  userId: string,
  category: ExerciseCategory
): Promise<LocalExercisePreset[]> {
  const saved = await db.exercisePresets
    .where('user_id')
    .equals(userId)
    .filter((p) => p.category === category)
    .toArray();

  const sortedSaved = [...saved].sort((a, b) =>
    (b.last_used_at ?? '').localeCompare(a.last_used_at ?? '')
  );

  const seenNames = new Set(
    sortedSaved.map((p) => p.exercise_name.trim().toLowerCase())
  );

  const fallbackDefaults: LocalExercisePreset[] = (
    DEFAULT_CATEGORY_PRESETS[category] ?? []
  )
    .filter((def) => !seenNames.has(def.name.trim().toLowerCase()))
    .map((def, index) => ({
      user_id: userId,
      exercise_name: def.name,
      category,
      weight_or_intensity: def.weightOrIntensity,
      reps_or_minutes: def.repsOrMinutes,
      distance_km: def.distanceKm,
      is_custom: false,
      last_used_at: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
      created_at: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
      synced: 1,
    }));

  return [...sortedSaved, ...fallbackDefaults];
}

export async function syncExercisePresets(userId: string): Promise<void> {
  if (!userId || userId === 'default_user' || !navigator.onLine) return;

  // 1. Push unsynced custom presets to Supabase
  const unsynced = await db.exercisePresets
    .where('user_id')
    .equals(userId)
    .filter((p) => Boolean(p.is_custom) && p.synced === 0)
    .toArray();

  for (const preset of unsynced) {
    if (preset.remote_id) {
      const { error } = await supabase
        .from('exercise_presets')
        .update({
          exercise_name: preset.exercise_name,
          category: preset.category,
          weight_or_intensity: preset.weight_or_intensity,
          reps_or_minutes: preset.reps_or_minutes,
          distance_km: preset.distance_km,
          last_used_at: preset.last_used_at,
        })
        .eq('id', preset.remote_id)
        .eq('user_id', userId);

      if (!error && preset.local_id !== undefined) {
        await db.exercisePresets.update(preset.local_id, { synced: 1 });
      }
    } else {
      const { data, error } = await supabase
        .from('exercise_presets')
        .insert({
          user_id: userId,
          exercise_name: preset.exercise_name,
          category: preset.category,
          weight_or_intensity: preset.weight_or_intensity,
          reps_or_minutes: preset.reps_or_minutes,
          distance_km: preset.distance_km,
          last_used_at: preset.last_used_at,
          created_at: preset.created_at,
        })
        .select('id')
        .single();

      if (!error && data && preset.local_id !== undefined) {
        await db.exercisePresets.update(preset.local_id, {
          remote_id: data.id as string,
          synced: 1,
        });
      }
    }
  }

  // 2. Pull remote custom presets into Dexie
  const { data, error } = await supabase
    .from('exercise_presets')
    .select(
      'id, user_id, exercise_name, category, weight_or_intensity, reps_or_minutes, distance_km, last_used_at, created_at'
    )
    .eq('user_id', userId)
    .order('last_used_at', { ascending: false });

  if (error || !data) return;

  const existingLocal = await db.exercisePresets
    .where('user_id')
    .equals(userId)
    .toArray();

  const byRemoteId = new Map<string, LocalExercisePreset>();
  const byCategoryName = new Map<string, LocalExercisePreset>();

  for (const row of existingLocal) {
    if (row.remote_id) {
      byRemoteId.set(row.remote_id, row);
    }
    byCategoryName.set(
      `${row.category}|${row.exercise_name.trim().toLowerCase()}`,
      row
    );
  }

  for (const remote of data as RemoteExercisePresetRow[]) {
    const nameKey = `${remote.category}|${remote.exercise_name.trim().toLowerCase()}`;
    const matched = byRemoteId.get(remote.id) ?? byCategoryName.get(nameKey);

    // Avoid clobbering local unsynced edits
    if (matched && matched.synced === 0) continue;

    const normalized: Omit<LocalExercisePreset, 'local_id'> = {
      remote_id: remote.id,
      user_id: remote.user_id,
      exercise_name: remote.exercise_name,
      category: remote.category,
      weight_or_intensity: Number(remote.weight_or_intensity) || 1,
      reps_or_minutes: Number(remote.reps_or_minutes) || 1,
      distance_km: Number(remote.distance_km) || 0,
      is_custom: true,
      last_used_at: remote.last_used_at,
      created_at: remote.created_at,
      synced: 1,
    };

    if (matched?.local_id !== undefined) {
      await db.exercisePresets.update(matched.local_id, normalized);
    } else {
      await db.exercisePresets.add(normalized);
    }
  }
}

export async function upsertExercisePreset(params: {
  userId: string;
  category: ExerciseCategory;
  exerciseName: string;
  weightOrIntensity: number;
  repsOrMinutes: number;
  distanceKm: number;
  isCustom?: boolean;
}): Promise<void> {
  const trimmed = params.exerciseName.trim();
  if (!trimmed) return;

  const nowIso = new Date().toISOString();
  const existingList = await db.exercisePresets
    .where('user_id')
    .equals(params.userId)
    .filter(
      (p) =>
        p.category === params.category &&
        p.exercise_name.trim().toLowerCase() === trimmed.toLowerCase()
    )
    .toArray();

  if (existingList.length > 0 && existingList[0].local_id !== undefined) {
    const existing = existingList[0];
    const localId = existing.local_id;
    const nextIsCustom = params.isCustom ?? existing.is_custom ?? true;

    if (localId !== undefined) {
        await db.exercisePresets.update(localId, {
        exercise_name: trimmed,
        weight_or_intensity: params.weightOrIntensity,
        reps_or_minutes: params.repsOrMinutes,
        distance_km: params.distanceKm,
        is_custom: nextIsCustom,
        last_used_at: nowIso,
        synced: nextIsCustom ? 0 : 1,
        });
    }
  } else {
    await db.exercisePresets.add({
      user_id: params.userId,
      exercise_name: trimmed,
      category: params.category,
      weight_or_intensity: params.weightOrIntensity,
      reps_or_minutes: params.repsOrMinutes,
      distance_km: params.distanceKm,
      is_custom: params.isCustom ?? true,
      last_used_at: nowIso,
      created_at: nowIso,
      synced: 0,
    });
  }

  await syncExercisePresets(params.userId);
}

export async function deleteExercisePreset(preset: LocalExercisePreset): Promise<void> {
  if (!preset.is_custom) return;

  if (preset.remote_id && navigator.onLine) {
    await supabase
      .from('exercise_presets')
      .delete()
      .eq('id', preset.remote_id)
      .eq('user_id', preset.user_id);
  }

  if (preset.local_id !== undefined) {
    await db.exercisePresets.delete(preset.local_id);
    return;
  }

  const matches = await db.exercisePresets
    .where('user_id')
    .equals(preset.user_id)
    .filter(
      (p) =>
        Boolean(p.is_custom) &&
        p.category === preset.category &&
        p.exercise_name.trim().toLowerCase() ===
          preset.exercise_name.trim().toLowerCase()
    )
    .toArray();

  for (const row of matches) {
    if (row.local_id !== undefined) {
      await db.exercisePresets.delete(row.local_id);
    }
  }
}