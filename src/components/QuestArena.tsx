import React, { useEffect, useState } from 'react';
import {
  Dumbbell,
  Shield,
  Zap,
  Flame,
  Heart,
  MapPin,
  Sparkles,
  Crown,
} from 'lucide-react';
import { db, type GameMode, type LocalInventoryItem, type PlayerProfile } from '../db/fitquestDb';
import { PixelHeroAvatar, PixelSlimeBoss, PixelSwordIcon } from './PixelArt';

interface QuestArenaProps {
  profile: PlayerProfile;
  onToggleMode: (mode: GameMode) => void;
  onOpenLogger: () => void;
  isAttacking?: boolean;
}

const BIOME_CLASSES: Record<string, string> = {
  'Starting Meadow': 'biome-meadow',
  'Whispering Woods': 'biome-woods',
  'Ironpeak Mountains': 'biome-mountains',
  'The Obsidian Wastes': 'biome-wastes',
  'Astral Citadel': 'biome-citadel',
};

export const QuestArena: React.FC<QuestArenaProps> = ({
  profile,
  onToggleMode,
  onOpenLogger,
  isAttacking = false,
}) => {
  const isAdventure = profile.current_mode === 'adventure';
  const enemyHpPct = Math.max(
    0,
    Math.min(100, Math.round((profile.enemy_hp_current / profile.enemy_hp_max) * 100))
  );
  const playerHpPct = Math.max(
    0,
    Math.min(100, Math.round((profile.hp_current / profile.hp_max) * 100))
  );
  const biomeClass =
    BIOME_CLASSES[profile.current_biome] ?? BIOME_CLASSES['Starting Meadow'];

  const activeTitle = profile.active_title ?? 'Novice Adventurer';

  const [equippedGear, setEquippedGear] = useState<LocalInventoryItem[]>([]);

  useEffect(() => {
    let active = true;

    async function loadEquippedGear() {
      const items = await db.inventory.where('user_id').equals(profile.id).toArray();
      if (!active) return;

      const bySlot = new Map<string, LocalInventoryItem>();
      for (const item of items) {
        if (item.equipped) {
          bySlot.set(item.slot, item);
        }
      }
      setEquippedGear(Array.from(bySlot.values()));
    }

    loadEquippedGear();
    return () => {
      active = false;
    };
  }, [profile.id, profile.attack, profile.defense, profile.stamina, profile.speed, isAttacking]);

  const equippedWeapon = equippedGear.find((item) => item.slot === 'weapon') ?? null;
  const equippedArmor = equippedGear.find((item) => item.slot === 'armor') ?? null;

  return (
    <div className={`min-h-full ${biomeClass} crt-scanlines px-4 pb-28 pt-3 text-slate-100`}>
      {/* Biome & Distance Odometer Bar */}
      <div className="rpg-window-steel mb-4 flex items-center justify-between px-3.5 py-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-emerald-400" />
          <span className="font-pixel-title text-[10px] text-amber-200">
            {profile.current_biome}
          </span>
        </div>
        <span className="border border-emerald-400/50 bg-emerald-950/90 px-2 py-0.5 font-pixel-title text-[9px] text-emerald-300">
          {Number(profile.total_distance_km).toFixed(1)} KM
        </span>
      </div>

      {/* Mode Switcher: Adventure vs. Training Dojo */}
      <div data-tutorial="quest-modes" className="rpg-window-steel mb-5 grid grid-cols-2 gap-1 p-1">
        <button
          type="button"
          onClick={() => onToggleMode('adventure')}
          className={`flex items-center justify-center gap-2 py-2.5 font-pixel-title text-[10px] transition ${
            isAdventure
              ? 'border-2 border-amber-200 bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <PixelSwordIcon className="h-4 w-4" />
          <span>Adventure</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleMode('training')}
          className={`flex items-center justify-center gap-2 py-2.5 font-pixel-title text-[10px] transition ${
            !isAdventure
              ? 'border-2 border-sky-200 bg-sky-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Dumbbell className="h-4 w-4" />
          <span>Dojo</span>
        </button>
      </div>

      {/* Main Arena Stage */}
      {isAdventure ? (
        <div className="rpg-window p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="border-2 border-amber-400/60 bg-amber-950/80 px-2.5 py-1 font-pixel-title text-[9px] text-amber-300">
              LV.{profile.enemy_level} BOSS
            </span>
            <span className="text-base text-slate-300">
              Focus:{' '}
              <strong className="capitalize text-amber-200">
                {profile.fitness_goal.replace('_', ' ')}
              </strong>
            </span>
          </div>

          {/* Pixel Boss Sprite & Hit Shake */}
          <div className="my-5 flex flex-col items-center">
            <div
              className={`relative flex flex-col items-center justify-center px-6 py-3 ${
                isAttacking ? 'animate-pixel-hit' : ''
              }`}
            >
              <PixelSlimeBoss className="h-28 w-28 animate-pixel-bob" />
              <span className="mt-2 border-2 border-amber-400/70 bg-slate-950 px-3 py-1 font-pixel-title text-[10px] text-amber-300">
                {profile.enemy_name}
              </span>
            </div>
          </div>

          {/* Segmented Boss HP Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-pixel-title text-[10px] text-rose-400">BOSS HP</span>
              <span className="font-pixel-title text-[10px] text-slate-200">
                {profile.enemy_hp_current}/{profile.enemy_hp_max}
              </span>
            </div>
            <div className="rpg-bar-track">
              <div
                className="rpg-bar-fill-boss"
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="rpg-window p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 border-2 border-sky-400/60 bg-sky-950/80 px-2.5 py-1 font-pixel-title text-[9px] text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              2.5X STAT SURGE
            </span>
            <span className="text-base text-slate-400">Dojo Training</span>
          </div>
          <p className="mb-4 text-lg leading-snug text-slate-200">
            Every set grants balanced XP to all attributes plus a{' '}
            <span className="font-bold text-sky-300">2.5x surge</span> to its primary stat.
          </p>

          {/* 5 Segmented Stat XP Bars */}
          <div className="space-y-3">
            {[
              { label: 'HP (Core / Mobility)', val: profile.hp_max, xp: profile.xp_hp, icon: Heart },
              { label: 'ATK (Upper Body)', val: profile.attack, xp: profile.xp_attack, icon: Shield },
              { label: 'DEF (Full Body)', val: profile.defense, xp: profile.xp_defense, icon: Shield },
              { label: 'SPD (Lower Body)', val: profile.speed, xp: profile.xp_speed, icon: Zap },
              { label: 'STA (Cardio)', val: profile.stamina, xp: profile.xp_stamina, icon: Flame },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-lg font-bold text-slate-200">
                      <Icon className="h-4 w-4 text-amber-300" />
                      {stat.label}
                    </span>
                    <span className="font-pixel-title text-[9px] text-slate-200">
                      {stat.val}{' '}
                      <span className="text-sky-300">({stat.xp}/100)</span>
                    </span>
                  </div>
                  <div className="rpg-bar-track">
                    <div
                      className="rpg-bar-fill-xp"
                      style={{ width: `${Math.min(100, stat.xp)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Player Status Window with Custom Sprite & Title */}
      <div className="rpg-window-steel mt-4 p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center border-2 border-amber-300/70 bg-slate-950">
            <PixelHeroAvatar
              avatarClass={profile.avatar_class}
              avatarColor={profile.avatar_color}
              bodyType={profile.body_type}
              skinTone={profile.skin_tone}
              hairStyle={profile.hair_style}
              equippedWeapon={
                equippedWeapon
                  ? { itemName: equippedWeapon.item_name, rarity: equippedWeapon.rarity }
                  : null
              }
              equippedArmor={
                equippedArmor
                  ? { itemName: equippedArmor.item_name, rarity: equippedArmor.rarity }
                  : null
              }
              className="h-14 w-14 animate-pixel-bob"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-pixel-title text-[10px] text-emerald-300">
                {profile.username}
              </span>
              <span className="shrink-0 font-pixel-title text-[9px] text-amber-300">
                LV.{profile.level}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-base font-bold text-amber-100">
              <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="truncate">{activeTitle}</span>
            </div>
          </div>
        </div>

        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-pixel-title text-[9px] text-emerald-300">HERO HP</span>
          <span className="font-pixel-title text-[9px] text-slate-200">
            {profile.hp_current}/{profile.hp_max}
          </span>
        </div>
        <div className="rpg-bar-track mb-3">
          <div
            className="rpg-bar-fill-hp"
            style={{ width: `${playerHpPct}%` }}
          />
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="border-2 border-slate-600 bg-slate-950/90 py-1.5">
            <div className="font-pixel-title text-[8px] text-slate-400">ATK</div>
            <div className="mt-1 font-pixel-title text-xs text-rose-400">{profile.attack}</div>
          </div>
          <div className="border-2 border-slate-600 bg-slate-950/90 py-1.5">
            <div className="font-pixel-title text-[8px] text-slate-400">DEF</div>
            <div className="mt-1 font-pixel-title text-xs text-amber-300">{profile.defense}</div>
          </div>
          <div className="border-2 border-slate-600 bg-slate-950/90 py-1.5">
            <div className="font-pixel-title text-[8px] text-slate-400">SPD</div>
            <div className="mt-1 font-pixel-title text-xs text-sky-400">{profile.speed}</div>
          </div>
          <div className="border-2 border-slate-600 bg-slate-950/90 py-1.5">
            <div className="font-pixel-title text-[8px] text-slate-400">STA</div>
            <div className="mt-1 font-pixel-title text-xs text-purple-400">{profile.stamina}</div>
          </div>
        </div>
      </div>

      {/* Primary 16-Bit Action Button */}
      <button
        data-tutorial="log-workout-btn"
        type="button"
        onClick={onOpenLogger}
        className="rpg-btn-gold mt-5 flex w-full items-center justify-center gap-2.5 py-4"
      >
        <PixelSwordIcon className="h-5 w-5" />
        <span>LOG EXERCISE & STRIKE</span>
      </button>
    </div>
  );
};