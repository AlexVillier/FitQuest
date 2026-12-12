import { db, type ExerciseCategory, type LocalWorkoutLog } from '../db/fitquestDb';

export interface PersonalBestEvaluation {
  isPersonalBest: boolean;
  recordsBroken: string[];
  bonusMultiplier: number;
}

interface EvaluatePersonalBestInput {
  userId: string;
  exerciseName: string;
  category: ExerciseCategory;
  volumeOrDuration: number;
  weight?: number | null;
  reps?: number | null;
  distanceKm?: number;
}

const PB_BONUS_MULTIPLIER = 1.35; // +35% bonus damage & XP on top of normal/crit output

function getCardioMinutes(log: {
  reps?: number | null;
  volume_or_duration?: number | null;
}): number {
  if (typeof log.reps === 'number' && log.reps > 0) {
    return log.reps;
  }
  return Number(log.volume_or_duration) || 0;
}

export async function evaluateExercisePersonalBest({
  userId,
  exerciseName,
  category,
  volumeOrDuration,
  weight,
  reps,
  distanceKm = 0,
}: EvaluatePersonalBestInput): Promise<PersonalBestEvaluation> {
  const normalizedName = exerciseName.trim().toLowerCase();

  const priorLogs: LocalWorkoutLog[] = await db.workoutLogs
    .where('user_id')
    .equals(userId)
    .filter((log) => log.exercise_name.trim().toLowerCase() === normalizedName)
    .toArray();

  if (priorLogs.length === 0) {
    return {
      isPersonalBest: false,
      recordsBroken: [],
      bonusMultiplier: 1,
    };
  }

  const recordsBroken: string[] = [];

  if (category === 'cardio') {
    const currentMinutes = getCardioMinutes({ reps, volume_or_duration: volumeOrDuration });

    // 1. Longest Distance
    if (distanceKm > 0) {
      const prevMaxDist = Math.max(0, ...priorLogs.map((l) => Number(l.distance_km) || 0));
      if (prevMaxDist > 0 && distanceKm > prevMaxDist) {
        recordsBroken.push(`LONGEST DISTANCE (${distanceKm.toFixed(2)} KM)`);
      }
    }

    // 2. Shortest KM Time (lowest true min/km)
    if (distanceKm > 0 && currentMinutes > 0) {
      const currentPace = currentMinutes / distanceKm;
      const priorPaces = priorLogs
        .filter((l) => Number(l.distance_km) > 0)
        .map((l) => {
          const mins = getCardioMinutes(l);
          return mins > 0 ? mins / Number(l.distance_km) : null;
        })
        .filter((p): p is number => p !== null);

      if (priorPaces.length > 0) {
        const bestPriorPace = Math.min(...priorPaces);
        if (currentPace < bestPriorPace) {
          recordsBroken.push(`FASTEST PACE (${currentPace.toFixed(2)} MIN/KM)`);
        }
      }
    }

    // 3. Longest Cardio Duration
    if (currentMinutes > 0) {
      const prevMaxMinutes = Math.max(0, ...priorLogs.map((l) => getCardioMinutes(l)));
      if (prevMaxMinutes > 0 && currentMinutes > prevMaxMinutes) {
        recordsBroken.push(`LONGEST DURATION (${currentMinutes} MIN)`);
      }
    }
  } else {
    // 1. Heaviest Weight
    if (typeof weight === 'number' && weight > 0) {
      const prevMaxWeight = Math.max(
        0,
        ...priorLogs.map((l) => (typeof l.weight === 'number' ? l.weight : 0))
      );
      if (prevMaxWeight > 0 && weight > prevMaxWeight) {
        recordsBroken.push(`MAX WEIGHT (${weight})`);
      }
    }

    // 2. Most Reps
    if (typeof reps === 'number' && reps > 0) {
      const prevMaxReps = Math.max(
        0,
        ...priorLogs.map((l) => (typeof l.reps === 'number' ? l.reps : 0))
      );
      if (prevMaxReps > 0 && reps > prevMaxReps) {
        recordsBroken.push(`MOST REPS (${reps})`);
      }
    }

    // 3. Peak Total Volume
    if (recordsBroken.length === 0 && volumeOrDuration > 0) {
      const prevMaxVolume = Math.max(
        0,
        ...priorLogs.map((l) => Number(l.volume_or_duration) || 0)
      );
      if (prevMaxVolume > 0 && volumeOrDuration > prevMaxVolume) {
        recordsBroken.push(`PEAK VOLUME (${volumeOrDuration})`);
      }
    }

    // 4. Longest Distance on non-cardio exercises
    if (distanceKm > 0) {
      const prevMaxDist = Math.max(0, ...priorLogs.map((l) => Number(l.distance_km) || 0));
      if (prevMaxDist > 0 && distanceKm > prevMaxDist) {
        recordsBroken.push(`LONGEST DISTANCE (${distanceKm.toFixed(2)} KM)`);
      }
    }
  }

  return {
    isPersonalBest: recordsBroken.length > 0,
    recordsBroken,
    bonusMultiplier: recordsBroken.length > 0 ? PB_BONUS_MULTIPLIER : 1,
  };
}