import { supabase } from './supabase';
import {
  db,
  type ExerciseCategory,
  type LocalQuestBoardEntry,
  type LocalWorkoutLog,
  type PlayerProfile,
  type QuestCadence,
  type QuestDifficulty,
  type QuestRewardItem,
} from '../db/fitquestDb';
import {
  displayToLbs,
  formatDistance,
  formatWeight,
  getUnitPreferences,
  lbsToDisplay,
  type WeightUnit,
} from './units';

export function getDailyPeriodKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeeklyPeriodKey(date = new Date()): string {
  const copy = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = copy.getUTCDay() || 7;
  copy.setUTCDate(copy.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((copy.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${copy.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getPbWeightIncrementDisplay(
  weightUnit: WeightUnit,
  difficulty: QuestDifficulty,
  seed: number
): number {
  if (weightUnit === 'kg') {
    const kgIncrements = difficulty === 'hard' ? [2.5, 5, 7.5, 10] : [2.5, 5];
    return kgIncrements[(seed >>> 6) % kgIncrements.length];
  }

  const lbsIncrements = difficulty === 'hard' ? [5, 10, 15, 20] : [5, 10];
  return lbsIncrements[(seed >>> 6) % lbsIncrements.length];
}

function buildRewardItem(
  level: number,
  cadence: QuestCadence,
  difficulty: QuestDifficulty,
  seed: number
): QuestRewardItem | null {
  if (difficulty === 'easy' && cadence === 'daily') return null;

  const slots: QuestRewardItem['slot'][] = ['weapon', 'armor', 'trinket'];
  const stats: QuestRewardItem['bonus_stat'][] = ['attack', 'defense', 'speed', 'stamina', 'hp'];
  const prefixes = ['Iron', 'Vanguard', 'Titan', 'Swift', 'Aether', 'Sunforged'];
  const nouns: Record<QuestRewardItem['slot'], string> = {
    weapon: 'Blade',
    armor: 'Plate',
    trinket: 'Charm',
  };

  const slot = slots[seed % slots.length];
  const stat = stats[(seed >>> 2) % stats.length];
  const prefix = prefixes[(seed >>> 4) % prefixes.length];

  const rarity: QuestRewardItem['rarity'] =
    difficulty === 'hard'
      ? cadence === 'weekly'
        ? 'Mythic'
        : 'Epic'
      : difficulty === 'medium'
        ? cadence === 'weekly'
          ? 'Epic'
          : 'Rare'
        : 'Uncommon';

  const mult =
    rarity === 'Mythic' ? 3.2 : rarity === 'Epic' ? 2.2 : rarity === 'Rare' ? 1.6 : 1.2;
  const baseStat = stat === 'hp' ? 10 : 3;

  return {
    item_name: `${prefix} ${nouns[slot]}`,
    slot,
    rarity,
    bonus_stat: stat,
    bonus_value: Math.max(2, Math.round((baseStat + level * 0.9) * mult)),
    purchase_price: null,
  };
}

function computeHistoricalStats(logs: LocalWorkoutLog[]) {
  // Canonical units in FitQuestDB: weight is in lbs, distance_km is in km
  const weightsLbs = logs
    .map((l) => (typeof l.weight === 'number' ? l.weight : 0))
    .filter((w) => w > 0);
  const repsList = logs
    .map((l) => (typeof l.reps === 'number' ? l.reps : 0))
    .filter((r) => r > 0);
  const distancesKm = logs.map((l) => Number(l.distance_km) || 0).filter((d) => d > 0);

  const avgWeightLbs =
    weightsLbs.length > 0 ? weightsLbs.reduce((a, b) => a + b, 0) / weightsLbs.length : 45;
  const maxWeightLbs = weightsLbs.length > 0 ? Math.max(...weightsLbs) : 65;
  const avgReps =
    repsList.length > 0 ? repsList.reduce((a, b) => a + b, 0) / repsList.length : 20;
  const maxReps = repsList.length > 0 ? Math.max(...repsList) : 35;
  const avgDistanceKm =
    distancesKm.length > 0 ? distancesKm.reduce((a, b) => a + b, 0) / distancesKm.length : 1.6;

  const byExercise = new Map<
    string,
    { category: ExerciseCategory; internalScore: number; bestReps: number; bestWeightLbs: number }
  >();

  for (const log of logs) {
    const key = log.exercise_name.trim();
    if (!key) continue;
    const prev = byExercise.get(key);
    const internalScore = Number(log.volume_or_duration) || 0;
    const reps = typeof log.reps === 'number' ? log.reps : 0;
    const weightLbs = typeof log.weight === 'number' ? log.weight : 0;

    if (!prev || internalScore > prev.internalScore) {
      byExercise.set(key, {
        category: log.category,
        internalScore,
        bestReps: Math.max(prev?.bestReps ?? 0, reps),
        bestWeightLbs: Math.max(prev?.bestWeightLbs ?? 0, weightLbs),
      });
    }
  }

  const topExercises = Array.from(byExercise.entries())
    .sort((a, b) => b[1].internalScore - a[1].internalScore)
    .slice(0, 3);

  return {
    avgWeightLbs,
    maxWeightLbs,
    avgReps,
    maxReps,
    avgDistanceKm,
    topExercises,
  };
}

function buildOfferForDifficulty(
  profile: PlayerProfile,
  logs: LocalWorkoutLog[],
  cadence: QuestCadence,
  periodKey: string,
  difficulty: QuestDifficulty
): LocalQuestBoardEntry {
  const nowIso = new Date().toISOString();
  const id = `${profile.id}:${cadence}:${periodKey}:${difficulty}`;
  const seed = hashSeed(id);
  const stats = computeHistoricalStats(logs);
  const unitPrefs = getUnitPreferences();
  const lvl = Math.max(1, profile.level);
  const periodMult = cadence === 'weekly' ? 4.2 : 1;
  const diffGoldMult = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 1.85 : 3.1;
  const rewardGold = Math.round((25 + lvl * 14) * periodMult * diffGoldMult);
  const rewardItem = buildRewardItem(lvl, cadence, difficulty, seed);

  const chosen = stats.topExercises[seed % Math.max(1, stats.topExercises.length)];
  const exerciseName = chosen?.[0];
  const category = chosen?.[1]?.category;

  if (difficulty === 'easy') {
    const target = cadence === 'weekly' ? 3 : 1;
    return {
      id,
      user_id: profile.id,
      cadence,
      period_key: periodKey,
      difficulty,
      title: cadence === 'weekly' ? 'Steady Guild Cadence' : 'Daily Warmup Strike',
      description:
        cadence === 'weekly'
          ? `Complete ${target} logged workouts this week.`
          : 'Log at least 1 workout session today.',
      metric_type: 'workouts',
      target_value: target,
      current_value: 0,
      status: 'offered',
      reward_gold: rewardGold,
      reward_item: rewardItem,
      updated_at: nowIso,
      synced: 0,
    };
  }

  if (difficulty === 'medium') {
    const useDistance = stats.avgDistanceKm >= 1.5 && seed % 3 === 0;
    if (useDistance) {
      const targetKm = Number(
        Math.max(1.6, stats.avgDistanceKm * (cadence === 'weekly' ? 3.2 : 1.05)).toFixed(2)
      );
      return {
        id,
        user_id: profile.id,
        cadence,
        period_key: periodKey,
        difficulty,
        title: cadence === 'weekly' ? 'Trailblazer March' : 'Cross-Realm Stride',
        description: `Cover ${formatDistance(targetKm, unitPrefs.distanceUnit, 1)} across logged workouts.`,
        metric_type: 'distance_km',
        target_value: targetKm,
        current_value: 0,
        status: 'offered',
        reward_gold: rewardGold,
        reward_item: rewardItem,
        updated_at: nowIso,
        synced: 0,
      };
    }

    const useWeight =
      category !== 'cardio' && (chosen?.[1]?.bestWeightLbs ?? 0) > 0 && seed % 2 === 1;

    if (useWeight) {
      const baseWeightLbs = chosen?.[1]?.bestWeightLbs || stats.avgWeightLbs;
      const baseDisplay = lbsToDisplay(baseWeightLbs, unitPrefs.weightUnit);
      const incrementDisplay = getPbWeightIncrementDisplay(unitPrefs.weightUnit, 'medium', seed);
      const targetDisplay =
        cadence === 'weekly'
          ? Math.max(baseDisplay, Math.round(baseDisplay + incrementDisplay))
          : Math.max(incrementDisplay, Math.round(baseDisplay));
      const targetLbs = Number(displayToLbs(targetDisplay, unitPrefs.weightUnit).toFixed(2));

      return {
        id,
        user_id: profile.id,
        cadence,
        period_key: periodKey,
        difficulty,
        title: exerciseName ? `${exerciseName} Load Trial` : 'Iron Load Push',
        description: exerciseName
          ? `Lift ${formatWeight(targetLbs, unitPrefs.weightUnit, 1)} on ${exerciseName}.`
          : `Lift ${formatWeight(targetLbs, unitPrefs.weightUnit, 1)} in a logged set.`,
        metric_type: 'weight',
        category,
        exercise_name: exerciseName,
        target_value: targetLbs,
        current_value: 0,
        status: 'offered',
        reward_gold: rewardGold,
        reward_item: rewardItem,
        updated_at: nowIso,
        synced: 0,
      };
    }

    const baseReps = chosen?.[1]?.bestReps || stats.avgReps;
    const targetReps =
      cadence === 'weekly'
        ? Math.max(20, Math.round(baseReps * 3.2))
        : Math.max(10, Math.ceil(baseReps * 1.1), Math.round(baseReps) + 2);

    return {
      id,
      user_id: profile.id,
      cadence,
      period_key: periodKey,
      difficulty,
      title: exerciseName ? `${exerciseName} Rep Trial` : 'Repetition Surge',
      description: exerciseName
        ? `Complete ${targetReps} reps of ${exerciseName}.`
        : `Complete ${targetReps} reps across workouts.`,
      metric_type: 'reps',
      category,
      exercise_name: exerciseName,
      target_value: targetReps,
      current_value: 0,
      status: 'offered',
      reward_gold: rewardGold,
      reward_item: rewardItem,
      updated_at: nowIso,
      synced: 0,
    };
  }

  // Hard: tailored near current PB using realistic gym plate increments
  if (cadence === 'weekly') {
    const targetPrs = Math.max(2, Math.min(5, Math.ceil(logs.length / 12) + 1));
    return {
      id,
      user_id: profile.id,
      cadence,
      period_key: periodKey,
      difficulty,
      title: 'Relentless Record Breaker',
      description: `Log ${targetPrs} Personal Best / Critical workouts this week.`,
      metric_type: 'pr_count',
      target_value: targetPrs,
      current_value: 0,
      status: 'offered',
      reward_gold: rewardGold,
      reward_item: rewardItem,
      updated_at: nowIso,
      synced: 0,
    };
  }

  const hasWeightPb = category !== 'cardio' && (chosen?.[1]?.bestWeightLbs ?? 0) > 0;
  if (hasWeightPb) {
    const pbWeightLbs = chosen?.[1]?.bestWeightLbs ?? stats.maxWeightLbs;
    const pbDisplay = lbsToDisplay(pbWeightLbs, unitPrefs.weightUnit);
    const incrementDisplay = getPbWeightIncrementDisplay(unitPrefs.weightUnit, 'hard', seed);
    const targetDisplay = Math.round(pbDisplay + incrementDisplay);
    const targetLbs = Number(displayToLbs(targetDisplay, unitPrefs.weightUnit).toFixed(2));

    return {
      id,
      user_id: profile.id,
      cadence,
      period_key: periodKey,
      difficulty,
      title: exerciseName ? `Apex ${exerciseName} Lift` : 'Heavy PB Attempt',
      description: exerciseName
        ? `Lift ${formatWeight(targetLbs, unitPrefs.weightUnit, 1)} on ${exerciseName} (+${incrementDisplay} ${unitPrefs.weightUnit.toUpperCase()} over PB).`
        : `Lift ${formatWeight(targetLbs, unitPrefs.weightUnit, 1)} in a session (+${incrementDisplay} ${unitPrefs.weightUnit.toUpperCase()} over PB).`,
      metric_type: 'weight',
      category,
      exercise_name: exerciseName,
      target_value: targetLbs,
      current_value: 0,
      status: 'offered',
      reward_gold: rewardGold,
      reward_item: rewardItem,
      updated_at: nowIso,
      synced: 0,
    };
  }

  const pbReps = Math.max(chosen?.[1]?.bestReps ?? 0, stats.maxReps);
  const targetReps = Math.max(
    15,
    Math.ceil(pbReps * 1.2),
    Math.round(pbReps) + 4
  );
  return {
    id,
    user_id: profile.id,
    cadence,
    period_key: periodKey,
    difficulty,
    title: exerciseName ? `Apex ${exerciseName} Reps` : 'Limit-Breaker Reps',
    description: exerciseName
      ? `Hit ${targetReps} reps on ${exerciseName} (near your PB).`
      : `Hit ${targetReps} reps in a session (near your PB).`,
    metric_type: 'reps',
    category,
    exercise_name: exerciseName,
    target_value: targetReps,
    current_value: 0,
    status: 'offered',
    reward_gold: rewardGold,
    reward_item: rewardItem,
    updated_at: nowIso,
    synced: 0,
  };
}

const STATUS_RANK: Record<LocalQuestBoardEntry['status'], number> = {
  offered: 0,
  expired: 0,
  accepted: 1,
  completed: 2,
  claimed: 3,
};

const shouldTakeRemote = (
  local: LocalQuestBoardEntry | undefined,
  remote: { status: LocalQuestBoardEntry['status']; current_value: number; updated_at: string }
): boolean => {
  if (!local) return true;
  if (local.synced === 1) return true;

  const localRank = STATUS_RANK[local.status] ?? 0;
  const remoteRank = STATUS_RANK[remote.status] ?? 0;
  if (remoteRank !== localRank) return remoteRank > localRank;

  if (remote.current_value !== local.current_value) {
    return remote.current_value > local.current_value;
  }

  return new Date(remote.updated_at).getTime() >= new Date(local.updated_at).getTime();
};

export async function syncQuestBoard(profile: PlayerProfile): Promise<LocalQuestBoardEntry[]> {
  const dailyKey = getDailyPeriodKey();
  const weeklyKey = getWeeklyPeriodKey();

  if (navigator.onLine) {
    const { data, error } = await supabase
      .from('user_quests')
      .select('*')
      .eq('user_id', profile.id)
      .in('period_key', [dailyKey, weeklyKey]);

    if (!error && data) {
      for (const row of data) {
        const local = await db.questBoard.get(String(row.id));
        if (
          shouldTakeRemote(local, {
            status: row.status as LocalQuestBoardEntry['status'],
            current_value: Number(row.current_value),
            updated_at: String(row.updated_at),
          })
        ) {
          await db.questBoard.put({
            id: String(row.id),
            user_id: String(row.user_id),
            cadence: row.cadence as QuestCadence,
            period_key: String(row.period_key),
            difficulty: row.difficulty as QuestDifficulty,
            title: String(row.title),
            description: String(row.description),
            metric_type: row.metric_type as LocalQuestBoardEntry['metric_type'],
            category: row.category as ExerciseCategory | undefined,
            exercise_name: row.exercise_name ? String(row.exercise_name) : undefined,
            target_value: Number(row.target_value),
            current_value: Number(row.current_value),
            status: row.status as LocalQuestBoardEntry['status'],
            reward_gold: Number(row.reward_gold),
            reward_item: (row.reward_item as QuestRewardItem | null) ?? null,
            accepted_at: row.accepted_at ?? undefined,
            completed_at: row.completed_at ?? undefined,
            claimed_at: row.claimed_at ?? undefined,
            updated_at: String(row.updated_at),
            synced: 1,
          });
        }
      }
    }
  }

  const logs = await db.workoutLogs.where('user_id').equals(profile.id).toArray();
  const existing = await db.questBoard.where('user_id').equals(profile.id).toArray();
  const byId = new Map(existing.map((q) => [q.id, q]));

  const difficulties: QuestDifficulty[] = ['easy', 'medium', 'hard'];
  const toInsert: LocalQuestBoardEntry[] = [];

  for (const [cadence, periodKey] of [
    ['daily', dailyKey],
    ['weekly', weeklyKey],
  ] as const) {
    for (const diff of difficulties) {
      const entry = buildOfferForDifficulty(profile, logs, cadence, periodKey, diff);
      if (!byId.has(entry.id)) {
        toInsert.push(entry);
      }
    }
  }

  if (toInsert.length > 0) {
    await db.questBoard.bulkPut(toInsert);
  }

  const unsynced = await db.questBoard
    .where('user_id')
    .equals(profile.id)
    .filter((q) => q.synced === 0)
    .toArray();

  if (navigator.onLine && unsynced.length > 0) {
    const payload = unsynced.map(({ synced: _s, ...rest }) => rest);
    const { error } = await supabase.from('user_quests').upsert(payload, { onConflict: 'id' });
    if (!error) {
      await db.questBoard.bulkPut(unsynced.map((q) => ({ ...q, synced: 1 })));
    }
  }

  return db.questBoard
    .where('user_id')
    .equals(profile.id)
    .filter(
      (q) =>
        (q.cadence === 'daily' && q.period_key === dailyKey) ||
        (q.cadence === 'weekly' && q.period_key === weeklyKey)
    )
    .toArray();
}

export async function acceptQuestOffer(quest: LocalQuestBoardEntry): Promise<void> {
  const periodQuests = await db.questBoard
    .where('user_id')
    .equals(quest.user_id)
    .filter((q) => q.cadence === quest.cadence && q.period_key === quest.period_key)
    .toArray();

  const alreadyLocked = periodQuests.some(
    (q) => q.status === 'accepted' || q.status === 'completed' || q.status === 'claimed'
  );
  if (alreadyLocked) return;

  const nowIso = new Date().toISOString();
  const updated: LocalQuestBoardEntry = {
    ...quest,
    status: 'accepted',
    accepted_at: nowIso,
    updated_at: nowIso,
    synced: 0,
  };
  await db.questBoard.put(updated);

  if (navigator.onLine) {
    const { synced: _s, ...payload } = updated;
    const { error } = await supabase.from('user_quests').upsert(payload, { onConflict: 'id' });
    if (!error) {
      await db.questBoard.put({ ...updated, synced: 1 });
    }
  }
}

export async function applyWorkoutToActiveQuests(params: {
  userId: string;
  exerciseName: string;
  category: ExerciseCategory;
  reps?: number | null;
  weightLbs?: number | null;
  distanceKm: number;
  isPrOrCrit: boolean;
}): Promise<void> {
  const dailyKey = getDailyPeriodKey();
  const weeklyKey = getWeeklyPeriodKey();

  const active = await db.questBoard
    .where('user_id')
    .equals(params.userId)
    .filter(
      (q) =>
        q.status === 'accepted' &&
        ((q.cadence === 'daily' && q.period_key === dailyKey) ||
          (q.cadence === 'weekly' && q.period_key === weeklyKey))
    )
    .toArray();

  if (active.length === 0) return;

  const nowIso = new Date().toISOString();
  const updatedEntries: LocalQuestBoardEntry[] = [];

  for (const q of active) {
    const matchesExercise =
      !q.exercise_name ||
      q.exercise_name.trim().toLowerCase() === params.exerciseName.trim().toLowerCase();

    let nextValue = q.current_value;
    let changed = false;

    if (q.metric_type === 'workouts') {
      nextValue = Math.min(q.target_value, q.current_value + 1);
      changed = true;
    } else if (q.metric_type === 'distance_km' && params.distanceKm > 0) {
      nextValue = Math.min(q.target_value, Number((q.current_value + params.distanceKm).toFixed(2)));
      changed = true;
    } else if (q.metric_type === 'pr_count' && params.isPrOrCrit) {
      nextValue = Math.min(q.target_value, q.current_value + 1);
      changed = true;
    } else if (q.metric_type === 'reps' && matchesExercise && (params.reps ?? 0) > 0) {
      nextValue = Math.min(q.target_value, q.current_value + Number(params.reps));
      changed = true;
    } else if (q.metric_type === 'weight' && matchesExercise && (params.weightLbs ?? 0) > 0) {
      const peakWeightLbs = Math.max(q.current_value, Number(params.weightLbs));
      if (peakWeightLbs > q.current_value) {
        nextValue = Math.min(q.target_value, peakWeightLbs);
        changed = true;
      }
    }

    if (!changed) continue;

    const completed = nextValue >= q.target_value;
    updatedEntries.push({
      ...q,
      current_value: nextValue,
      status: completed ? 'completed' : 'accepted',
      completed_at: completed ? nowIso : q.completed_at,
      updated_at: nowIso,
      synced: 0,
    });
  }

  if (updatedEntries.length === 0) return;
  await db.questBoard.bulkPut(updatedEntries);

  if (navigator.onLine) {
    const payload = updatedEntries.map(({ synced: _s, ...rest }) => rest);
    const { error } = await supabase.from('user_quests').upsert(payload, { onConflict: 'id' });
    if (!error) {
      await db.questBoard.bulkPut(updatedEntries.map((q) => ({ ...q, synced: 1 })));
    }
  }
}

export async function claimQuestReward(
  quest: LocalQuestBoardEntry,
  profile: PlayerProfile,
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>
): Promise<void> {
  if (quest.status !== 'completed') return;

  const nowIso = new Date().toISOString();
  const claimed: LocalQuestBoardEntry = {
    ...quest,
    status: 'claimed',
    claimed_at: nowIso,
    updated_at: nowIso,
    synced: 0,
  };
  await db.questBoard.put(claimed);

  await updateProfile({ gold: Number(profile.gold ?? 0) + quest.reward_gold });

  if (quest.reward_item) {
    const localId = await db.inventory.add({
      user_id: profile.id,
      item_name: quest.reward_item.item_name,
      slot: quest.reward_item.slot,
      rarity: quest.reward_item.rarity,
      bonus_stat: quest.reward_item.bonus_stat,
      bonus_value: quest.reward_item.bonus_value,
      purchase_price: quest.reward_item.purchase_price ?? null,
      equipped: false,
      synced: 0,
    });

    if (navigator.onLine) {
      const { data, error } = await supabase
        .from('inventory')
        .insert({
          user_id: profile.id,
          item_name: quest.reward_item.item_name,
          slot: quest.reward_item.slot,
          rarity: quest.reward_item.rarity,
          bonus_stat: quest.reward_item.bonus_stat,
          bonus_value: quest.reward_item.bonus_value,
          purchase_price: quest.reward_item.purchase_price ?? null,
          equipped: false,
        })
        .select('id')
        .single();

      if (!error && data) {
        await db.inventory.update(localId, { synced: 1, remote_id: String(data.id) });
      }
    }
  }

  if (navigator.onLine) {
    const { synced: _s, ...payload } = claimed;
    const { error } = await supabase.from('user_quests').upsert(payload, { onConflict: 'id' });
    if (!error) {
      await db.questBoard.put({ ...claimed, synced: 1 });
    }
  }
}