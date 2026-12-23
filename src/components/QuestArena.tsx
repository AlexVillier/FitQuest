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
  Swords,
  Coins,
  ScrollText,
} from 'lucide-react';
import { db, type GameMode, type LocalInventoryItem, type PlayerProfile } from '../db/fitquestDb';
import type { CombatOutcome } from '../hooks/useWorkoutLogger';
import {
  formatDistance,
  getUnitPreferences,
  UNIT_PREFS_CHANGE_EVENT,
  type UnitPreferences,
} from '../lib/units';
import { PixelHeroAvatar, PixelSlimeBoss, PixelSwordIcon } from './PixelArt';

interface QuestArenaProps {
  profile: PlayerProfile;
  onToggleMode: (mode: GameMode) => void;
  onOpenLogger: () => void;
  onOpenQuestBoard: () => void;
  isAttacking?: boolean;
  combatOutcome?: CombatOutcome | null;
}

type BattleAnimPhase = 'strike' | 'crit' | 'defeat' | null;

const BIOME_CONFIG: Record<
  string,
  {
    wrapperClass: string;
    groundClass: string;
    tag: string;
  }
> = {
  'Starting Meadow': {
    wrapperClass: 'biome-meadow',
    groundClass:
      'border-t-2 border-emerald-400/50 bg-gradient-to-t from-emerald-950/90 via-emerald-900/35 to-transparent',
    tag: 'SUNLIT MEADOW',
  },
  'Whispering Woods': {
    wrapperClass: 'biome-woods',
    groundClass:
      'border-t-2 border-lime-500/50 bg-gradient-to-t from-green-950/95 via-emerald-950/40 to-transparent',
    tag: 'ANCIENT CANOPY',
  },
  'Ironpeak Mountains': {
    wrapperClass: 'biome-mountains',
    groundClass:
      'border-t-2 border-slate-400/50 bg-gradient-to-t from-slate-900/95 via-slate-800/40 to-transparent',
    tag: 'HIGHLAND CRAGS',
  },
  'The Obsidian Wastes': {
    wrapperClass: 'biome-wastes',
    groundClass:
      'border-t-2 border-rose-500/50 bg-gradient-to-t from-rose-950/95 via-stone-950/50 to-transparent',
    tag: 'ASHEN RIFT',
  },
  'Astral Citadel': {
    wrapperClass: 'biome-citadel',
    groundClass:
      'border-t-2 border-indigo-400/50 bg-gradient-to-t from-indigo-950/95 via-purple-950/40 to-transparent',
    tag: 'CELESTIAL SANCTUM',
  },
};

export const QuestArena: React.FC<QuestArenaProps> = ({
  profile,
  onToggleMode,
  onOpenLogger,
  onOpenQuestBoard,
  isAttacking = false,
  combatOutcome = null,
}) => {
  const isAdventure = profile.current_mode === 'adventure';
  const enemyHpPct = Math.max(
    0,
    Math.min(100, Math.round((profile.enemy_hp_current / Math.max(1, profile.enemy_hp_max)) * 100))
  );
  const playerHpPct = Math.max(
    0,
    Math.min(100, Math.round((profile.hp_current / Math.max(1, profile.hp_max)) * 100))
  );

  const biome = BIOME_CONFIG[profile.current_biome] ?? BIOME_CONFIG['Starting Meadow'];
  const activeTitle = profile.active_title ?? 'Novice Adventurer';

  const [unitPrefs, setUnitPrefs] = useState<UnitPreferences>(() => getUnitPreferences());
  const [equippedGear, setEquippedGear] = useState<LocalInventoryItem[]>([]);
  const [animPhase, setAnimPhase] = useState<BattleAnimPhase>(null);
  const [floatingDamage, setFloatingDamage] = useState<{
    value: number;
    isCritical: boolean;
    key: number;
  } | null>(null);

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<UnitPreferences>).detail;
      if (detail) setUnitPrefs(detail);
    };
    window.addEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
  }, []);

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
  }, [profile.id, profile.attack, profile.defense, profile.stamina, profile.speed, isAttacking, combatOutcome]);

  useEffect(() => {
    if (!combatOutcome) {
      if (isAttacking) {
        setAnimPhase('strike');
        const t = window.setTimeout(() => setAnimPhase(null), 550);
        return () => window.clearTimeout(t);
      }
      return;
    }

    const timers: number[] = [];

    const startTimer = window.setTimeout(() => {
      if (combatOutcome.damageDealt > 0) {
        setFloatingDamage({
          value: combatOutcome.damageDealt,
          isCritical: combatOutcome.isCritical,
          key: Date.now(),
        });
      }

      if (combatOutcome.enemyDefeated) {
        setAnimPhase(combatOutcome.isCritical ? 'crit' : 'defeat');
        if (combatOutcome.isCritical) {
          timers.push(
            window.setTimeout(() => {
              setAnimPhase('defeat');
            }, 360)
          );
        }
        timers.push(
          window.setTimeout(() => {
            setAnimPhase(null);
            setFloatingDamage(null);
          }, 1150)
        );
      } else if (combatOutcome.isCritical) {
        setAnimPhase('crit');
        timers.push(
          window.setTimeout(() => {
            setAnimPhase(null);
            setFloatingDamage(null);
          }, 720)
        );
      } else if (combatOutcome.damageDealt > 0 || isAttacking) {
        setAnimPhase('strike');
        timers.push(
          window.setTimeout(() => {
            setAnimPhase(null);
            setFloatingDamage(null);
          }, 560)
        );
      }
    }, 220);

    timers.push(startTimer);

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [combatOutcome, isAttacking]);

  const equippedWeapon = equippedGear.find((item) => item.slot === 'weapon') ?? null;
  const equippedArmor = equippedGear.find((item) => item.slot === 'armor') ?? null;

  const heroAnimClass =
    animPhase === 'crit'
      ? 'animate-hero-crit'
      : animPhase === 'strike' || animPhase === 'defeat'
        ? 'animate-hero-strike'
        : 'animate-pixel-bob';

  const enemyAnimClass =
    animPhase === 'defeat'
      ? 'animate-enemy-vanquished'
      : animPhase === 'crit'
        ? 'animate-enemy-crit'
        : animPhase === 'strike'
          ? 'animate-enemy-hit'
          : 'animate-pixel-bob';

  return (
    <div className={`min-h-full ${biome.wrapperClass} crt-scanlines px-4 pb-28 pt-3 text-slate-100`}>
      {/* Biome, Gold & Distance Odometer Bar */}
      <div className="rpg-window-steel mb-4 flex items-center justify-between gap-2 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate font-pixel-title text-[10px] text-amber-200">
            {profile.current_biome}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="flex items-center gap-1 border border-amber-400/60 bg-amber-950/90 px-2 py-0.5 font-pixel-title text-[9px] text-amber-300">
            <Coins className="h-3.5 w-3.5 shrink-0" />
            <span>{Number(profile.gold ?? 0)}G</span>
          </span>
          <span className="border border-emerald-400/50 bg-emerald-950/90 px-2 py-0.5 font-pixel-title text-[9px] text-emerald-300">
            {formatDistance(Number(profile.total_distance_km || 0), unitPrefs.distanceUnit, 1)}
          </span>
        </div>
      </div>

      {/* Mode Switcher: Adventure vs. Training Dojo */}
      <div data-tutorial="quest-modes" className="rpg-window-steel mb-3 grid grid-cols-2 gap-1 p-1">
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

      {/* Guild Quest Board Trigger */}
      <button
        type="button"
        onClick={onOpenQuestBoard}
        className="rpg-window-steel mb-5 flex w-full items-center justify-center gap-2 py-2.5 font-pixel-title text-[9px] text-amber-300 transition hover:border-amber-300"
      >
        <ScrollText className="h-4 w-4 shrink-0" />
        <span>GUILD QUEST BOARD</span>
      </button>

      {/* Main Arena Stage */}
      {isAdventure ? (
        <div className="rpg-window space-y-4 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="border-2 border-amber-400/60 bg-amber-950/80 px-2.5 py-1 font-pixel-title text-[9px] text-amber-300">
              LV.{profile.enemy_level} BOSS
            </span>
            <span className="font-pixel-title text-[8px] text-slate-300">
              {biome.tag}
            </span>
          </div>

          {/* Battle Scene: Hero on Left vs. Enemy on Right in Biome Space */}
          <div
            className={`relative overflow-hidden border-2 border-slate-700/90 bg-slate-950/75 px-3 pt-5 pb-3 ${biome.groundClass}`}
          >
            {animPhase === 'crit' && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                <div className="animate-crit-flash flex items-center gap-1.5 border-2 border-amber-200 bg-amber-500/90 px-3 py-1 font-pixel-title text-[10px] text-slate-950 shadow-lg">
                  <Sparkles className="h-4 w-4" />
                  <span>CRITICAL HIT!</span>
                </div>
              </div>
            )}

            {animPhase === 'defeat' && (
              <div className="pointer-events-none absolute inset-x-0 top-2 z-20 flex justify-center">
                <span className="border-2 border-emerald-300 bg-emerald-950/95 px-3 py-1 font-pixel-title text-[9px] text-emerald-300">
                  ENEMY DEFEATED!
                </span>
              </div>
            )}

            {floatingDamage && (
              <div
                key={floatingDamage.key}
                className={`pointer-events-none absolute right-6 top-2 z-20 font-pixel-title text-xs ${
                  floatingDamage.isCritical
                    ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                    : 'text-rose-400'
                }`}
              >
                -{floatingDamage.value}
              </div>
            )}

            <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              {/* Left: Player Hero */}
              <div className="flex flex-col items-center">
                <div className={heroAnimClass}>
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
                    className="h-24 w-24"
                  />
                </div>
                <span className="mt-1.5 max-w-full truncate border border-emerald-400/60 bg-slate-950/95 px-2 py-0.5 font-pixel-title text-[8px] text-emerald-300">
                  {profile.username}
                </span>
              </div>

              {/* Center VS / Strike Marker */}
              <div className="mb-7 flex flex-col items-center justify-center">
                <Swords
                  className={`h-4 w-4 ${
                    animPhase === 'crit'
                      ? 'text-amber-300'
                      : animPhase
                        ? 'text-rose-400'
                        : 'text-slate-500'
                  }`}
                />
              </div>

              {/* Right: Target Enemy */}
              <div className="flex flex-col items-center">
                <div className={enemyAnimClass}>
                  <PixelSlimeBoss className="h-24 w-24" />
                </div>
                <span className="mt-1.5 max-w-full truncate border border-amber-400/70 bg-slate-950/95 px-2 py-0.5 font-pixel-title text-[8px] text-amber-300">
                  {profile.enemy_name}
                </span>
              </div>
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

      {/* Player Status Window */}
      <div className="rpg-window-steel mt-4 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 text-base font-bold text-amber-100">
            <Crown className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="truncate">{activeTitle}</span>
          </div>
          <span className="shrink-0 font-pixel-title text-[9px] text-amber-300">
            LV.{profile.level}
          </span>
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