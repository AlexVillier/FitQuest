import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  db,
  type ExerciseCategory,
  type LocalInventoryItem,
  type LocalWorkoutLog,
  type PlayerProfile,
} from '../db/fitquestDb';
import { generateLootDrop, processWorkout } from '../lib/gameEngine';
import {
  applyStatLevelUps,
  getBiomeForDistance,
  spawnNextEnemy,
} from '../lib/rpgProgression';

export interface LogWorkoutParams {
  exerciseName: string;
  category: ExerciseCategory;
  volumeOrDuration: number; // e.g., weight * reps, or minutes
  distanceKm?: number;
}

export interface CombatOutcome {
  damageDealt: number;
  isCritical: boolean;
  xpEarned: number;
  specializedStat: string;
  enemyDefeated: boolean;
  defeatedEnemyName?: string;
  lootDropped?: LocalInventoryItem;
  biomeUnlocked?: string;
}

interface UseWorkoutLoggerProps {
  profile: PlayerProfile | null;
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>;
}

export function useWorkoutLogger({ profile, updateProfile }: UseWorkoutLoggerProps) {
  const [logging, setLogging] = useState(false);
  const [syncingLogs, setSyncingLogs] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<CombatOutcome | null>(null);

  // 1. Sync any offline workout logs and loot items to Supabase
  const syncOfflineRecords = useCallback(async () => {
    if (!profile || !navigator.onLine) return;

    setSyncingLogs(true);
    try {
      const unsyncedLogs = await db.workoutLogs
        .where({ user_id: profile.id, synced: 0 })
        .toArray();

      for (const log of unsyncedLogs) {
        const { data, error } = await supabase
          .from('workout_logs')
          .insert({
            user_id: log.user_id,
            exercise_name: log.exercise_name,
            category: log.category,
            volume_or_duration: log.volume_or_duration,
            distance_km: log.distance_km,
            is_pr: log.is_pr,
            damage_dealt: log.damage_dealt,
            xp_earned: log.xp_earned,
            created_at: log.created_at,
          })
          .select('id')
          .single();

        if (!error && data && log.local_id) {
          await db.workoutLogs.update(log.local_id, {
            synced: 1,
            remote_id: data.id,
          });
        }
      }

      const unsyncedLoot = await db.inventory
        .where({ user_id: profile.id, synced: 0 })
        .toArray();

      for (const item of unsyncedLoot) {
        const { data, error } = await supabase
          .from('inventory')
          .insert({
            user_id: item.user_id,
            item_name: item.item_name,
            slot: item.slot,
            rarity: item.rarity,
            bonus_stat: item.bonus_stat,
            bonus_value: item.bonus_value,
            equipped: item.equipped,
          })
          .select('id')
          .single();

        if (!error && data && item.local_id) {
          await db.inventory.update(item.local_id, {
            synced: 1,
            remote_id: data.id,
          });
        }
      }
    } finally {
      setSyncingLogs(false);
    }
  }, [profile]);

  // 2. Calculate 14-day rolling baseline for the specific exercise from Dexie
  const getRollingBaseline = useCallback(
    async (userId: string, exerciseName: string): Promise<number> => {
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const recentLogs = await db.workoutLogs
        .where('user_id')
        .equals(userId)
        .filter(
          (log) =>
            log.exercise_name.toLowerCase() === exerciseName.trim().toLowerCase() &&
            log.created_at >= fourteenDaysAgo
        )
        .toArray();

      if (recentLogs.length === 0) return 0;

      const total = recentLogs.reduce((sum, item) => sum + item.volume_or_duration, 0);
      return total / recentLogs.length;
    },
    []
  );

  // 3. Main action: log workout, apply XP/combat, drop loot, and queue sync
  const logWorkout = useCallback(
    async ({
      exerciseName,
      category,
      volumeOrDuration,
      distanceKm = 0,
    }: LogWorkoutParams): Promise<CombatOutcome | null> => {
      if (!profile) return null;
      setLogging(true);

      try {
        const rollingBaseline = await getRollingBaseline(profile.id, exerciseName);

        // Run RPG math
        const result = processWorkout(profile, {
          category,
          effortScore: volumeOrDuration,
          rollingBaseline,
          distanceKm,
        });

        const isTraining = profile.current_mode === 'training';
        const effectiveDamage = isTraining ? 0 : result.damageDealt;

        // Distribute base XP to all stats + extra specialized XP to primary stat
        const generalXp = Math.round(result.baseXP * 0.25);
        const bonusXp = isTraining ? result.specializedXP : result.baseXP;

        const nextXp = {
          xp_hp: (profile.xp_hp ?? 0) + generalXp + (category === 'core_mobility' ? bonusXp : 0),
          xp_attack: (profile.xp_attack ?? 0) + generalXp + (category === 'upper' ? bonusXp : 0),
          xp_defense: (profile.xp_defense ?? 0) + generalXp + (category === 'full_body' ? bonusXp : 0),
          xp_speed: (profile.xp_speed ?? 0) + generalXp + (category === 'lower' ? bonusXp : 0),
          xp_stamina: (profile.xp_stamina ?? 0) + generalXp + (category === 'cardio' ? bonusXp : 0),
        };

        // Distance & Biome check
        const newDistance = Number((Number(profile.total_distance_km) + distanceKm).toFixed(2));
        const newBiome = getBiomeForDistance(newDistance);
        const biomeUnlocked =
          newBiome !== profile.current_biome ? newBiome : undefined;

        // Adventure Mode combat & loot check
        let enemyDefeated = false;
        let defeatedEnemyName: string | undefined;
        let lootDropped: LocalInventoryItem | undefined;
        let enemyPatch: Partial<PlayerProfile> = {};

        if (!isTraining) {
          const remainingEnemyHp = profile.enemy_hp_current - effectiveDamage;

          if (remainingEnemyHp <= 0) {
            enemyDefeated = true;
            defeatedEnemyName = profile.enemy_name;

            const rawLoot = generateLootDrop(profile.enemy_level);
            const newItem: LocalInventoryItem = {
              user_id: profile.id,
              item_name: rawLoot.item_name,
              slot: rawLoot.slot as LocalInventoryItem['slot'],
              rarity: rawLoot.rarity as LocalInventoryItem['rarity'],
              bonus_stat: rawLoot.bonus_stat as LocalInventoryItem['bonus_stat'],
              bonus_value: rawLoot.bonus_value,
              equipped: false,
              synced: 0,
            };

            const localId = await db.inventory.add(newItem);
            lootDropped = { ...newItem, local_id: localId };

            enemyPatch = spawnNextEnemy(profile.enemy_level + 1, newBiome);
          } else {
            enemyPatch = { enemy_hp_current: remainingEnemyHp };
          }
        }

        // Compute stat level-ups
        const mergedForLevelCheck: PlayerProfile = {
          ...profile,
          ...nextXp,
        };
        const levelUpPatch = applyStatLevelUps(mergedForLevelCheck);

        const nowIso = new Date().toISOString();

        // Save workout log locally first
        const newLog: LocalWorkoutLog = {
          user_id: profile.id,
          exercise_name: exerciseName.trim(),
          category,
          volume_or_duration: volumeOrDuration,
          distance_km: distanceKm,
          is_pr: result.isCritical,
          damage_dealt: effectiveDamage,
          xp_earned: bonusXp + generalXp * 5,
          created_at: nowIso,
          synced: 0,
        };
        await db.workoutLogs.add(newLog);

        // Update profile locally + queue Supabase patch
        await updateProfile({
          ...nextXp,
          ...levelUpPatch,
          ...enemyPatch,
          total_distance_km: newDistance,
          current_biome: newBiome,
          last_workout_at: nowIso,
        });

        // Attempt immediate background sync if online
        void syncOfflineRecords();

        const outcome: CombatOutcome = {
          damageDealt: effectiveDamage,
          isCritical: result.isCritical,
          xpEarned: newLog.xp_earned,
          specializedStat: result.specializedStat,
          enemyDefeated,
          defeatedEnemyName,
          lootDropped,
          biomeUnlocked,
        };

        setLastOutcome(outcome);
        return outcome;
      } finally {
        setLogging(false);
      }
    },
    [profile, getRollingBaseline, updateProfile, syncOfflineRecords]
  );

  // Automatically flush unsynced logs & loot when connection returns
  useEffect(() => {
    if (!profile) return;
    void syncOfflineRecords();

    const handleOnline = () => {
      void syncOfflineRecords();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [profile, syncOfflineRecords]);

  return {
    logWorkout,
    logging,
    syncingLogs,
    lastOutcome,
    clearOutcome: () => setLastOutcome(null),
    syncOfflineRecords,
  };
}