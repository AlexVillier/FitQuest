import Dexie, { type Table } from 'dexie';

export type FitnessGoal = 'strength' | 'weight_loss' | 'endurance' | 'wellness';
export type GameMode = 'training' | 'adventure';
export type ExerciseCategory = 'upper' | 'lower' | 'cardio' | 'core_mobility' | 'full_body';

export interface PlayerProfile {
  id: string;
  username: string;
  fitness_goal: FitnessGoal;
  current_mode: GameMode;
  level: number;
  hp_current: number;
  hp_max: number;
  attack: number;
  defense: number;
  speed: number;
  stamina: number;
  xp_hp: number;
  xp_attack: number;
  xp_defense: number;
  xp_speed: number;
  xp_stamina: number;
  total_distance_km: number;
  current_biome: string;
  enemy_name: string;
  enemy_hp_current: number;
  enemy_hp_max: number;
  enemy_level: number;
  last_workout_at: string;
}

export interface LocalWorkoutLog {
  local_id?: number;
  remote_id?: string;
  user_id: string;
  exercise_name: string;
  category: ExerciseCategory;
  volume_or_duration: number;
  distance_km: number;
  is_pr: boolean;
  damage_dealt: number;
  xp_earned: number;
  created_at: string;
  synced: number; // 0 = pending upload, 1 = synced to Supabase
}

export interface LocalInventoryItem {
  local_id?: number;
  remote_id?: string;
  user_id: string;
  item_name: string;
  slot: 'weapon' | 'armor' | 'trinket';
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Mythic';
  bonus_stat: 'attack' | 'defense' | 'speed' | 'stamina' | 'hp';
  bonus_value: number;
  equipped: boolean;
  synced: number; // 0 = pending upload, 1 = synced
}

export interface PendingProfileSync {
  id?: number;
  user_id: string;
  patch: Partial<PlayerProfile>;
  created_at: number;
}

class FitQuestDatabase extends Dexie {
  profiles!: Table<PlayerProfile, string>;
  pendingSyncs!: Table<PendingProfileSync, number>;
  workoutLogs!: Table<LocalWorkoutLog, number>;
  inventory!: Table<LocalInventoryItem, number>;

  constructor() {
    super('FitQuestDB');
    this.version(2).stores({
      profiles: 'id, username',
      pendingSyncs: '++id, user_id, created_at',
      workoutLogs: '++local_id, user_id, exercise_name, synced, created_at',
      inventory: '++local_id, user_id, equipped, synced',
    });
  }
}

export const db = new FitQuestDatabase();