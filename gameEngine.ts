export type FitnessGoal = 'strength' | 'weight_loss' | 'endurance' | 'wellness';
export type ExerciseCategory = 'upper' | 'lower' | 'cardio' | 'core_mobility' | 'full_body';

export interface PlayerStats {
  level: number;
  hp_current: number;
  hp_max: number;
  attack: number;
  defense: number;
  speed: number;
  stamina: number;
  fitness_goal: FitnessGoal;
}

export interface WorkoutInput {
  category: ExerciseCategory;
  effortScore: number;      // e.g., weight * reps, or distance * intensity
  rollingBaseline: number;  // User's 14-day average effortScore for this exercise
  distanceKm?: number;
}

// 1. Goal Alignment Multiplier
const GOAL_BONUSES: Record<FitnessGoal, ExerciseCategory[]> = {
  strength: ['upper', 'lower', 'full_body'],
  weight_loss: ['cardio', 'full_body'],
  endurance: ['cardio', 'lower'],
  wellness: ['core_mobility', 'cardio', 'upper', 'lower', 'full_body'],
};

export function processWorkout(player: PlayerStats, workout: WorkoutInput) {
  // Relative Effort: 1.0 = average workout, >1.0 = pushing harder, >1.2 = Critical Hit PR
  const baseline = workout.rollingBaseline > 0 ? workout.rollingBaseline : workout.effortScore;
  const effortRatio = Math.min(Math.max(workout.effortScore / baseline, 0.5), 2.0);
  const isCritical = effortRatio >= 1.2;
  const critMultiplier = isCritical ? 1.5 : 1.0;

  // Check if exercise aligns with user's personal fitness goal
  const isGoalAligned = GOAL_BONUSES[player.fitness_goal].includes(workout.category);
  const goalMultiplier = isGoalAligned ? 1.2 : 1.0;

  // Base XP Calculation
  const baseXP = Math.round(50 * effortRatio * goalMultiplier * critMultiplier);

  // Stat Specialization Mapping
  const primaryStatMap: Record<ExerciseCategory, keyof PlayerStats> = {
    upper: 'attack',
    lower: 'speed',
    cardio: 'stamina',
    core_mobility: 'hp_max',
    full_body: 'defense',
  };

  // Adventure Mode Damage Formula
  const activeStat = player[primaryStatMap[workout.category]] as number;
  const rawDamage = (activeStat * 2.5 + player.attack) * effortRatio * goalMultiplier * critMultiplier;
  const damageDealt = Math.round(rawDamage);

  return {
    damageDealt,
    isCritical,
    baseXP,
    specializedStat: primaryStatMap[workout.category],
    specializedXP: Math.round(baseXP * 2.5), // 2.5x bonus in Training Mode
  };
}

// 2. Biome Progression by Cumulative Distance
export function getBiomeForDistance(totalKm: number): string {
  if (totalKm >= 500) return 'Astral Citadel';
  if (totalKm >= 250) return 'The Obsidian Wastes';
  if (totalKm >= 100) return 'Ironpeak Mountains';
  if (totalKm >= 25) return 'Whispering Woods';
  return 'Starting Meadow';
}

// 3. Random Loot Generator upon Enemy Defeat
export function generateLootDrop(enemyLevel: number) {
  const roll = Math.random() * 100 + enemyLevel * 1.5;
  let rarity = 'Common';
  let statMultiplier = 1;

  if (roll > 98) { rarity = 'Mythic'; statMultiplier = 5; }
  else if (roll > 90) { rarity = 'Epic'; statMultiplier = 3.5; }
  else if (roll > 75) { rarity = 'Rare'; statMultiplier = 2.2; }
  else if (roll > 50) { rarity = 'Uncommon'; statMultiplier = 1.5; }

  const slots = ['weapon', 'armor', 'trinket'];
  const stats = ['attack', 'defense', 'speed', 'stamina', 'hp'];
  const prefixes = ['Iron', 'Vanguard', 'Titan', 'Swift', 'Enduring', 'Aether'];
  const nouns: Record<string, string> = { weapon: 'Blade', armor: 'Plate', trinket: 'Amulet' };

  const slot = slots[Math.floor(Math.random() * slots.length)];
  const bonusStat = stats[Math.floor(Math.random() * stats.length)];
  const itemName = `${prefixes[Math.floor(Math.random() * prefixes.length)]} ${nouns[slot]}`;

  return {
    item_name: itemName,
    slot,
    rarity,
    bonus_stat: bonusStat,
    bonus_value: Math.max(1, Math.round((2 + enemyLevel * 0.8) * statMultiplier)),
  };
}