import Dexie, { type Table } from 'dexie';

export type FitnessGoal = 'strength' | 'weight_loss' | 'endurance' | 'wellness';
export type GameMode = 'training' | 'adventure';
export type ExerciseCategory = 'upper' | 'lower' | 'cardio' | 'core_mobility' | 'full_body';
export type AvatarClass = 'knight' | 'ranger' | 'mage' | 'monk';
export type AvatarColor = 'gold' | 'crimson' | 'emerald' | 'azure' | 'amethyst';
export type FriendshipStatus = 'pending' | 'accepted' | 'declined';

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
  gold: number;
  active_title?: string;
  avatar_class?: AvatarClass;
  avatar_color?: AvatarColor;
  body_type?: 'male' | 'female';
  skin_tone?: 'porcelain' | 'warm_fair' | 'olive' | 'bronze' | 'deep';
  hair_style?: 'crested' | 'flowing' | 'cropped' | 'hooded';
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
  weight?: number | null;
  reps?: number | null;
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
  purchase_price?: number | null;
}

export interface PendingProfileSync {
  id?: number;
  user_id: string;
  patch: Partial<PlayerProfile>;
  created_at: number;
  gold_delta?: number;
}

export interface LocalWeeklyChallenge {
  id: string;
  week_start: string;
  player_1_id: string;
  player_2_id: string;
  p1_goal_target: number;
  p1_current_progress: number;
  p2_goal_target: number;
  p2_current_progress: number;
  status: 'active' | 'completed';
  created_at?: string;
  synced: number; // 0 = pending remote sync, 1 = synced
  reward_claimed?: number; // 0 = unclaimed, 1 = claimed locally
}

export interface LocalExercisePreset {
  local_id?: number;
  remote_id?: string;
  user_id: string;
  exercise_name: string;
  category: ExerciseCategory;
  weight_or_intensity: number;
  reps_or_minutes: number;
  distance_km: number;
  is_custom?: boolean;
  last_used_at: string;
  created_at: string;
  synced: number;
}

export interface LocalFriendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at: string;
  updated_at: string;
  synced: number;
}

class FitQuestDatabase extends Dexie {
  profiles!: Table<PlayerProfile, string>;
  pendingSyncs!: Table<PendingProfileSync, number>;
  workoutLogs!: Table<LocalWorkoutLog, number>;
  inventory!: Table<LocalInventoryItem, number>;
  weeklyChallenges!: Table<LocalWeeklyChallenge, string>;
  exercisePresets!: Table<LocalExercisePreset, number>;
  friendships!: Table<LocalFriendship, string>;

  constructor() {
    super('FitQuestDB');

    this.version(7).stores({
      profiles: 'id, username',
      pendingSyncs: '++id, user_id, created_at, gold_delta',
      workoutLogs: '++local_id, user_id, exercise_name, synced, created_at',
      inventory: '++local_id, user_id, equipped, synced',
      weeklyChallenges: 'id, player_1_id, player_2_id, status, synced',
      exercisePresets: '++local_id, user_id, category, last_used_at, synced',
      friendships: 'id, requester_id, addressee_id, status, synced',
    });
  }
}

export const db = new FitQuestDatabase();