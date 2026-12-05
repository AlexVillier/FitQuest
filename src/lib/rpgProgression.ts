import type { PlayerProfile } from '../db/fitquestDb';

const BIOME_ENEMIES: Record<string, string[]> = {
  'Starting Meadow': ['Iron Slime', 'Bramblesprout', 'Training Golem'],
  'Whispering Woods': ['Dire Timberwolf', 'Moss Treant', 'Shadow Stalker'],
  'Ironpeak Mountains': ['Crag Wyvern', 'Granite Giant', 'Frost Drake'],
  'The Obsidian Wastes': ['Cinder Knight', 'Magma Hound', 'Ash Revenant'],
  'Astral Citadel': ['Starlight Titan', 'Void Warden', 'Celestial Colossus'],
};

export function getBiomeForDistance(totalKm: number): string {
  if (totalKm >= 500) return 'Astral Citadel';
  if (totalKm >= 250) return 'The Obsidian Wastes';
  if (totalKm >= 100) return 'Ironpeak Mountains';
  if (totalKm >= 25) return 'Whispering Woods';
  return 'Starting Meadow';
}

export function spawnNextEnemy(nextLevel: number, biome: string) {
  const pool = BIOME_ENEMIES[biome] ?? BIOME_ENEMIES['Starting Meadow'];
  const enemy_name = pool[(nextLevel - 1) % pool.length];
  const enemy_hp_max = Math.round(150 * Math.pow(1.18, nextLevel - 1));

  return {
    enemy_name,
    enemy_level: nextLevel,
    enemy_hp_max,
    enemy_hp_current: enemy_hp_max,
  };
}

// Converts accumulated stat XP into stat levels (100 XP per stat point)
export function applyStatLevelUps(profile: PlayerProfile): Partial<PlayerProfile> {
  const XP_PER_POINT = 100;

  const hpGain = Math.floor((profile.xp_hp ?? 0) / XP_PER_POINT);
  const atkGain = Math.floor((profile.xp_attack ?? 0) / XP_PER_POINT);
  const defGain = Math.floor((profile.xp_defense ?? 0) / XP_PER_POINT);
  const spdGain = Math.floor((profile.xp_speed ?? 0) / XP_PER_POINT);
  const staGain = Math.floor((profile.xp_stamina ?? 0) / XP_PER_POINT);

  const totalStatPointsGained = hpGain + atkGain + defGain + spdGain + staGain;
  const newHpMax = profile.hp_max + hpGain * 10;

  return {
    hp_max: newHpMax,
    hp_current: Math.min(newHpMax, profile.hp_current + hpGain * 10),
    attack: profile.attack + atkGain,
    defense: profile.defense + defGain,
    speed: profile.speed + spdGain,
    stamina: profile.stamina + staGain,
    xp_hp: (profile.xp_hp ?? 0) % XP_PER_POINT,
    xp_attack: (profile.xp_attack ?? 0) % XP_PER_POINT,
    xp_defense: (profile.xp_defense ?? 0) % XP_PER_POINT,
    xp_speed: (profile.xp_speed ?? 0) % XP_PER_POINT,
    xp_stamina: (profile.xp_stamina ?? 0) % XP_PER_POINT,
    level: profile.level + Math.floor(totalStatPointsGained / 3),
  };
}