import type { LocalWeeklyChallenge } from '../db/fitquestDb';

export function computeChallengeIncrement(
  challenge: LocalWeeklyChallenge,
  userId: string,
  distanceKm: number
): number {
  const isP1 = challenge.player_1_id === userId;
  const target = isP1 ? challenge.p1_goal_target : challenge.p2_goal_target;

  // Treat distance workouts as distance progress when target is a typical weekly km goal and distance was logged
  if (distanceKm > 0 && target >= 10) {
    return Number(distanceKm.toFixed(2));
  }

  return 1;
}

export function applyWorkoutToChallenge(
  challenge: LocalWeeklyChallenge,
  userId: string,
  distanceKm: number
): LocalWeeklyChallenge {
  const delta = computeChallengeIncrement(challenge, userId, distanceKm);
  const isP1 = challenge.player_1_id === userId;

  if (isP1) {
    const nextProgress = Number(
      Math.min(challenge.p1_goal_target, challenge.p1_current_progress + delta).toFixed(2)
    );
    const reachedGoal = nextProgress >= challenge.p1_goal_target;
    return {
      ...challenge,
      p1_current_progress: nextProgress,
      status: reachedGoal ? 'completed' : challenge.status,
      synced: 0,
    };
  }

  const nextProgress = Number(
    Math.min(challenge.p2_goal_target, challenge.p2_current_progress + delta).toFixed(2)
  );
  const reachedGoal = nextProgress >= challenge.p2_goal_target;
  return {
    ...challenge,
    p2_current_progress: nextProgress,
    status: reachedGoal ? 'completed' : challenge.status,
    synced: 0,
  };
}