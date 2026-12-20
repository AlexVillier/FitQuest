export type FitnessGoal = 'strength' | 'weight_loss' | 'endurance' | 'wellness';
export type ExerciseCategory = 'upper' | 'lower' | 'cardio' | 'core_mobility' | 'full_body';
export type GearSlot = 'weapon' | 'armor' | 'trinket';
export type GearRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Mythic';
export type BonusStat = 'attack' | 'defense' | 'speed' | 'stamina' | 'hp';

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

export interface ShopGearListing {
  id: string;
  item_name: string;
  slot: GearSlot;
  rarity: GearRarity;
  bonus_stat: BonusStat;
  bonus_value: number;
  price: number;
  min_level: number;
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

// 3. Gold Drop Generator upon Enemy Defeat (harder enemies drop more gold)
export function generateGoldDrop(enemyLevel: number): number {
  const safeLevel = Math.max(1, enemyLevel);
  const baseGold = 25 + safeLevel * 18 + Math.pow(safeLevel, 1.35) * 4;
  const jitter = 0.85 + Math.random() * 0.3; // +/- 15%
  return Math.max(10, Math.round(baseGold * jitter));
}

// 4. Level-Scaled Shop Stock Generator
export function generateShopListings(playerLevel: number): ShopGearListing[] {
  const lvl = Math.max(1, playerLevel);
  const scale = 1 + (lvl - 1) * 0.35;

  const catalog: Array<{
    id: string;
    item_name: string;
    slot: GearSlot;
    rarity: GearRarity;
    bonus_stat: BonusStat;
    baseBonus: number;
    basePrice: number;
    levelOffset: number;
  }> = [
    {
      id: 'starter-blade',
      item_name: 'Iron Training Blade',
      slot: 'weapon',
      rarity: 'Common',
      bonus_stat: 'attack',
      baseBonus: 3,
      basePrice: 60,
      levelOffset: 0,
    },
    {
      id: 'vanguard-greatsword',
      item_name: 'Vanguard Greatsword',
      slot: 'weapon',
      rarity: 'Rare',
      bonus_stat: 'attack',
      baseBonus: 7,
      basePrice: 160,
      levelOffset: 2,
    },
    {
      id: 'aether-edge',
      item_name: 'Aether Cleaver',
      slot: 'weapon',
      rarity: 'Epic',
      bonus_stat: 'attack',
      baseBonus: 12,
      basePrice: 320,
      levelOffset: 5,
    },
    {
      id: 'warden-plate',
      item_name: 'Warden Breastplate',
      slot: 'armor',
      rarity: 'Common',
      bonus_stat: 'defense',
      baseBonus: 3,
      basePrice: 65,
      levelOffset: 0,
    },
    {
      id: 'titan-aegis',
      item_name: 'Titan Aegis Mail',
      slot: 'armor',
      rarity: 'Rare',
      bonus_stat: 'hp',
      baseBonus: 18,
      basePrice: 175,
      levelOffset: 3,
    },
    {
      id: 'obsidian-bulwark',
      item_name: 'Obsidian Bulwark',
      slot: 'armor',
      rarity: 'Mythic',
      bonus_stat: 'defense',
      baseBonus: 18,
      basePrice: 460,
      levelOffset: 8,
    },
    {
      id: 'swift-talisman',
      item_name: 'Swift Strider Charm',
      slot: 'trinket',
      rarity: 'Uncommon',
      bonus_stat: 'speed',
      baseBonus: 5,
      basePrice: 110,
      levelOffset: 1,
    },
    {
      id: 'endurance-relic',
      item_name: 'Enduring Heart Seal',
      slot: 'trinket',
      rarity: 'Epic',
      bonus_stat: 'stamina',
      baseBonus: 11,
      basePrice: 290,
      levelOffset: 4,
    },
  ];

  const rarityPriceMult: Record<GearRarity, number> = {
    Common: 1,
    Uncommon: 1.15,
    Rare: 1.3,
    Epic: 1.5,
    Mythic: 1.8,
  };

  return catalog.map((entry) => {
    const bonus_value = Math.max(
      1,
      Math.round(entry.baseBonus * scale * (entry.bonus_stat === 'hp' ? 1.25 : 1))
    );
    const price = Math.max(
      25,
      Math.round(entry.basePrice * Math.pow(scale, 1.15) * rarityPriceMult[entry.rarity])
    );

    return {
      id: entry.id,
      item_name: entry.item_name,
      slot: entry.slot,
      rarity: entry.rarity,
      bonus_stat: entry.bonus_stat,
      bonus_value,
      price,
      min_level: Math.max(1, entry.levelOffset),
    };
  });
}

export const SELL_VALUE_RATIO = 0.4; // 40% of buy price

const RARITY_PRICE_MULT: Record<GearRarity, number> = {
  Common: 1,
  Uncommon: 1.15,
  Rare: 1.3,
  Epic: 1.5,
  Mythic: 1.8,
};

const BASE_PRICE_BY_RARITY: Record<GearRarity, number> = {
  Common: 60,
  Uncommon: 110,
  Rare: 165,
  Epic: 295,
  Mythic: 460,
};

export function calculateSellPrice(
  item: {
    rarity: GearRarity;
    bonus_stat: BonusStat;
    bonus_value: number;
    purchase_price?: number | null;
  },
  playerLevel: number,
  ratio: number = SELL_VALUE_RATIO
): number {
  const paid = item.purchase_price;
  if (typeof paid === 'number' && Number.isFinite(paid) && paid > 0) {
    const exactRefund = Math.floor(paid * ratio);
    return Math.max(1, Math.min(paid - 1, exactRefund));
  }

  // Fallback for legacy / non-shop items without a recorded purchase_price
  const lvl = Math.max(1, playerLevel);
  const scale = 1 + (lvl - 1) * 0.35;
  const basePrice = BASE_PRICE_BY_RARITY[item.rarity] ?? 60;
  const rarityMult = RARITY_PRICE_MULT[item.rarity] ?? 1;

  const estimatedBuyPrice = Math.max(
    25,
    Math.round(basePrice * Math.pow(scale, 1.15) * rarityMult)
  );

  const statBaseline = item.bonus_stat === 'hp' ? 12 : 4;
  const statFactor = Math.max(0.6, Math.min(1.4, item.bonus_value / (statBaseline * scale)));

  const rawSell = Math.round(estimatedBuyPrice * statFactor * ratio);
  return Math.max(5, Math.min(estimatedBuyPrice - 1, rawSell));
}