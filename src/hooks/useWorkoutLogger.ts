import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  db,
  type ExerciseCategory,
  type LocalInventoryItem,
  type LocalWorkoutLog,
  type PlayerProfile,
  type LocalWeeklyChallenge,
} from '../db/fitquestDb';
import { applyWorkoutToChallenge } from '../lib/challengeProgress';
import { generateGoldDrop, processWorkout } from '../lib/gameEngine';
import { evaluateExercisePersonalBest } from '../lib/personalBests';
import {
  applyStatLevelUps,
  getBiomeForDistance,
  spawnNextEnemy,
} from '../lib/rpgProgression';
import { pullRemoteWorkoutLogs } from '../lib/syncWorkoutLogs';
import { claimWeeklyChallengeVictory, type WeeklyVictoryReward } from '../lib/weeklyReward';
import { syncExercisePresets } from '../lib/exercisePresets';
import {
  displayToKm,
  displayToLbs,
  getUnitPreferences,
  type UnitPreferences,
} from '../lib/units';
import { applyWorkoutToActiveQuests } from '../lib/questBoard';

export interface LogWorkoutParams {
  exerciseName: string;
  category: ExerciseCategory;
  volumeOrDuration: number; // e.g., weight * reps, or minutes
  distanceKm?: number;
  weight?: number | null;
  reps?: number | null;
  inputUnits?: UnitPreferences;
}

export interface CombatOutcome {
  damageDealt: number;
  isCritical: boolean;
  isPersonalBest: boolean;
  recordsBroken: string[];
  xpEarned: number;
  specializedStat: string;
  enemyDefeated: boolean;
  defeatedEnemyName?: string;
  goldEarned: number;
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
  const [weeklyReward, setWeeklyReward] = useState<WeeklyVictoryReward | null>(null);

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
            weight: log.weight ?? null,
            reps: log.reps ?? null,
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
        if (item.remote_id) {
          // Existing server row: UPDATE instead of INSERT
          const { error } = await supabase
            .from('inventory')
            .update({
              equipped: item.equipped,
              purchase_price: item.purchase_price ?? null,
            })
            .eq('id', item.remote_id)
            .eq('user_id', profile.id);

          if (!error && item.local_id) {
            await db.inventory.update(item.local_id, { synced: 1 });
          }
          continue;
        }

        // Brand-new local-only row: INSERT once
        const { data, error } = await supabase
          .from('inventory')
          .insert({
            user_id: item.user_id,
            item_name: item.item_name,
            slot: item.slot,
            rarity: item.rarity,
            bonus_stat: item.bonus_stat,
            bonus_value: item.bonus_value,
            purchase_price: item.purchase_price ?? null,
            equipped: item.equipped,
          })
          .select('id')
          .single();

        if (!error && data && item.local_id) {
          await db.inventory.update(item.local_id, {
            synced: 1,
            remote_id: String(data.id),
          });
        }
      }

      const unsyncedChallenges = await db.weeklyChallenges
        .where('synced')
        .equals(0)
        .toArray();

      for (const item of unsyncedChallenges) {
        if (item.player_1_id === profile.id || item.player_2_id === profile.id) {
          await syncChallengeToSupabase(item);
        }
      }

      await pullRemoteWorkoutLogs(profile.id);
      await syncExercisePresets(profile.id);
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

  // 3. Main action: log workout, apply XP/combat, award gold on defeat, and queue sync
  const logWorkout = useCallback(
    async ({
      exerciseName,
      category,
      volumeOrDuration,
      distanceKm = 0,
      weight,
      reps,
      inputUnits,
    }: LogWorkoutParams): Promise<CombatOutcome | null> => {
      if (!profile) return null;
      setLogging(true);

      try {
        const prefs = inputUnits ?? getUnitPreferences();
        const isCardio = category === 'cardio';

        const canonicalWeight =
          typeof weight === 'number' && !isCardio
            ? Number(displayToLbs(weight, prefs.weightUnit).toFixed(2))
            : weight ?? null;

        const canonicalDistanceKm = Number(
          displayToKm(distanceKm, prefs.distanceUnit).toFixed(3)
        );

        const canonicalVolumeOrDuration =
          !isCardio &&
          canonicalWeight !== null &&
          typeof reps === 'number' &&
          reps > 0
            ? Number((canonicalWeight * reps).toFixed(2))
            : volumeOrDuration;

        const [rollingBaseline, pbEval] = await Promise.all([
          getRollingBaseline(profile.id, exerciseName),
          evaluateExercisePersonalBest({
            userId: profile.id,
            exerciseName,
            category,
            volumeOrDuration: canonicalVolumeOrDuration,
            weight: canonicalWeight,
            reps,
            distanceKm: canonicalDistanceKm,
          }),
        ]);

        // Run RPG math
        const result = processWorkout(profile, {
          category,
          effortScore: canonicalVolumeOrDuration,
          rollingBaseline,
          distanceKm: canonicalDistanceKm,
        });

        const isTraining = profile.current_mode === 'training';
        const rawDamage = Math.round(result.damageDealt * pbEval.bonusMultiplier);
        const effectiveDamage = isTraining ? 0 : rawDamage;

        // Distribute base XP to all stats + extra specialized XP to primary stat (with PB bonus)
        const generalXp = Math.round(result.baseXP * 0.25 * pbEval.bonusMultiplier);
        const bonusXp = Math.round(
          (isTraining ? result.specializedXP : result.baseXP) * pbEval.bonusMultiplier
        );

        const nextXp = {
          xp_hp: (profile.xp_hp ?? 0) + generalXp + (category === 'core_mobility' ? bonusXp : 0),
          xp_attack: (profile.xp_attack ?? 0) + generalXp + (category === 'upper' ? bonusXp : 0),
          xp_defense: (profile.xp_defense ?? 0) + generalXp + (category === 'full_body' ? bonusXp : 0),
          xp_speed: (profile.xp_speed ?? 0) + generalXp + (category === 'lower' ? bonusXp : 0),
          xp_stamina: (profile.xp_stamina ?? 0) + generalXp + (category === 'cardio' ? bonusXp : 0),
        };

        // Distance & Biome check
        const newDistance = Number(
          (Number(profile.total_distance_km) + canonicalDistanceKm).toFixed(2)
        );
        const newBiome = getBiomeForDistance(newDistance);
        const biomeUnlocked =
          newBiome !== profile.current_biome ? newBiome : undefined;

        // Adventure Mode combat & gold reward check
        let enemyDefeated = false;
        let defeatedEnemyName: string | undefined;
        let goldEarned = 0;
        let enemyPatch: Partial<PlayerProfile> = {};

        if (!isTraining) {
          const remainingEnemyHp = profile.enemy_hp_current - effectiveDamage;

          if (remainingEnemyHp <= 0) {
            enemyDefeated = true;
            defeatedEnemyName = profile.enemy_name;
            goldEarned = generateGoldDrop(profile.enemy_level);

            const nextGold = Number(profile.gold ?? 0) + goldEarned;
            enemyPatch = {
              ...spawnNextEnemy(profile.enemy_level + 1, newBiome),
              gold: nextGold,
            };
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

        // Save workout log locally first (in canonical LBS and KM)
        const newLog: LocalWorkoutLog = {
          user_id: profile.id,
          exercise_name: exerciseName.trim(),
          category,
          volume_or_duration: canonicalVolumeOrDuration,
          weight: canonicalWeight,
          reps: reps ?? null,
          distance_km: canonicalDistanceKm,
          is_pr: result.isCritical || pbEval.isPersonalBest,
          damage_dealt: effectiveDamage,
          xp_earned: bonusXp + generalXp * 5,
          created_at: nowIso,
          synced: 0,
        };
        await db.workoutLogs.add(newLog);
        await advanceActiveChallenges(profile.id, canonicalDistanceKm);
        await applyWorkoutToActiveQuests({
          userId: profile.id,
          exerciseName,
          category,
          reps,
          weightLbs: canonicalWeight,
          distanceKm: canonicalDistanceKm,
          isPrOrCrit: result.isCritical || pbEval.isPersonalBest,
        });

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
          isPersonalBest: pbEval.isPersonalBest,
          recordsBroken: pbEval.recordsBroken,
          xpEarned: newLog.xp_earned,
          specializedStat: result.specializedStat,
          enemyDefeated,
          defeatedEnemyName,
          goldEarned,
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

  const syncChallengeToSupabase = useCallback(async (item: LocalWeeklyChallenge) => {
    if (!navigator.onLine) return;

    const { error } = await supabase
      .from('weekly_challenges')
      .update({
        p1_current_progress: item.p1_current_progress,
        p2_current_progress: item.p2_current_progress,
        status: item.status,
      })
      .eq('id', item.id);

    if (!error) {
      await db.weeklyChallenges.update(item.id, { synced: 1 });
    }
  }, []);

  const advanceActiveChallenges = useCallback(
    async (userId: string, workoutDistanceKm: number) => {
      if (!profile) return;

      if (navigator.onLine) {
        const { data, error } = await supabase
          .from('weekly_challenges')
          .select('*')
          .or(`player_1_id.eq.${userId},player_2_id.eq.${userId}`)
          .eq('status', 'active');

        if (!error && data) {
          for (const row of data) {
            const existingLocal = await db.weeklyChallenges.get(row.id as string);
            if (!existingLocal || existingLocal.synced === 1) {
              await db.weeklyChallenges.put({
                id: row.id as string,
                week_start: row.week_start as string,
                player_1_id: row.player_1_id as string,
                player_2_id: row.player_2_id as string,
                p1_goal_target: Number(row.p1_goal_target),
                p1_current_progress: Number(row.p1_current_progress),
                p2_goal_target: Number(row.p2_goal_target),
                p2_current_progress: Number(row.p2_current_progress),
                status: (row.status as 'active' | 'completed') ?? 'active',
                created_at: row.created_at as string | undefined,
                synced: 1,
                reward_claimed: existingLocal?.reward_claimed ?? 0,
              });
            }
          }
        }
      }

      const activeLocal = await db.weeklyChallenges
        .where('status')
        .equals('active')
        .filter((c) => c.player_1_id === userId || c.player_2_id === userId)
        .toArray();

      for (const challenge of activeLocal) {
        const updated = applyWorkoutToChallenge(challenge, userId, workoutDistanceKm);
        await db.weeklyChallenges.put(updated);
        void syncChallengeToSupabase(updated);

        if (
          updated.status === 'completed' &&
          challenge.status !== 'completed' &&
          !challenge.reward_claimed
        ) {
          const reward = await claimWeeklyChallengeVictory(
            updated,
            profile,
            updateProfile
          );
          setWeeklyReward(reward);
        }
      }
    },
    [profile, updateProfile, syncChallengeToSupabase]
  );

  return {
    logWorkout,
    logging,
    syncingLogs,
    lastOutcome,
    clearOutcome: () => setLastOutcome(null),
    weeklyReward,
    clearWeeklyReward: () => setWeeklyReward(null),
    syncOfflineRecords,
  };
}