import type { PlayerProfile } from '../db/fitquestDb';

export interface CounterAttackResult {
  triggered: boolean;
  missedWindows: number;
  damageTaken: number;
  retreatedToCamp: boolean;
  newHpCurrent: number;
  newLastWorkoutAt: string;
}

const MS_PER_24_HOURS = 24 * 60 * 60 * 1000;

/**
 * Checks if at least 24 hours have elapsed since last_workout_at.
 * Caps missed windows at 7 per check so a long break feels fair rather than overwhelming.
 */
export function evaluateCounterAttack(
  profile: PlayerProfile,
  nowMs: number = Date.now()
): CounterAttackResult {
  const lastMs = Date.parse(profile.last_workout_at);
  const safeLastMs = Number.isNaN(lastMs) ? nowMs : lastMs;
  const elapsedMs = Math.max(0, nowMs - safeLastMs);

  const rawWindows = Math.floor(elapsedMs / MS_PER_24_HOURS);
  const missedWindows = Math.min(rawWindows, 7);

  if (missedWindows <= 0 || profile.current_mode === 'training') {
    return {
      triggered: false,
      missedWindows: 0,
      damageTaken: 0,
      retreatedToCamp: false,
      newHpCurrent: profile.hp_current,
      newLastWorkoutAt: profile.last_workout_at,
    };
  }

  // Enemy strike scales gently with enemy_level and is mitigated by player's Defense
  const rawEnemyStrikePerDay = 12 + profile.enemy_level * 4;
  const defenseMitigation = profile.defense / (profile.defense + 40); // asymptotic mitigation (never 100%)
  const mitigatedStrikePerDay = Math.max(
    2,
    Math.round(rawEnemyStrikePerDay * (1 - defenseMitigation))
  );

  const totalDamage = mitigatedStrikePerDay * missedWindows;
  const remainingHp = profile.hp_current - totalDamage;

  // If HP drops to 0 or below, retreat to camp at 35% max HP instead of permanent loss
  if (remainingHp <= 0) {
    const campHp = Math.max(10, Math.round(profile.hp_max * 0.35));
    return {
      triggered: true,
      missedWindows,
      damageTaken: totalDamage,
      retreatedToCamp: true,
      newHpCurrent: campHp,
      newLastWorkoutAt: new Date(nowMs).toISOString(),
    };
  }

  return {
    triggered: true,
    missedWindows,
    damageTaken: totalDamage,
    retreatedToCamp: false,
    newHpCurrent: remainingHp,
    newLastWorkoutAt: new Date(nowMs).toISOString(),
  };
}