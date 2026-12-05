import React from 'react';
import {
  Swords,
  Dumbbell,
  Shield,
  Zap,
  Flame,
  Heart,
  MapPin,
  Sparkles,
} from 'lucide-react';
import type { GameMode, PlayerProfile } from '../db/fitquestDb';

interface QuestArenaProps {
  profile: PlayerProfile;
  onToggleMode: (mode: GameMode) => void;
  onOpenLogger: () => void;
  isAttacking?: boolean;
}

const BIOME_GRADIENTS: Record<string, string> = {
  'Starting Meadow': 'from-emerald-900/60 via-slate-900 to-slate-950',
  'Whispering Woods': 'from-teal-950/80 via-slate-900 to-slate-950',
  'Ironpeak Mountains': 'from-indigo-950/80 via-slate-900 to-slate-950',
  'The Obsidian Wastes': 'from-rose-950/80 via-slate-900 to-slate-950',
  'Astral Citadel': 'from-purple-950/80 via-slate-900 to-slate-950',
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
  const bgGradient =
    BIOME_GRADIENTS[profile.current_biome] ?? BIOME_GRADIENTS['Starting Meadow'];

  return (
    <div className={`min-h-full bg-gradient-to-b ${bgGradient} px-4 pb-28 pt-3 text-slate-100`}>
      {/* Biome & Distance Odometer Pill */}
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/70 px-3.5 py-2 backdrop-blur">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-emerald-400" />
          <span className="text-xs font-semibold tracking-wide text-slate-200">
            {profile.current_biome}
          </span>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
          {Number(profile.total_distance_km).toFixed(1)} km traveled
        </span>
      </div>

      {/* Mode Switcher: Adventure vs. Training */}
      <div className="mb-5 grid grid-cols-2 rounded-2xl border border-white/10 bg-slate-950/80 p-1">
        <button
          type="button"
          onClick={() => onToggleMode('adventure')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
            isAdventure
              ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Swords className="h-4 w-4" />
          Adventure
        </button>
        <button
          type="button"
          onClick={() => onToggleMode('training')}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
            !isAdventure
              ? 'bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/20'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Dumbbell className="h-4 w-4" />
          Training Dojo
        </button>
      </div>

      {/* Main Arena Stage */}
      {isAdventure ? (
        <div className="rounded-3xl border border-amber-500/20 bg-slate-900/80 p-5 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
              Lv. {profile.enemy_level} Boss
            </span>
            <span className="text-xs font-medium text-slate-400">
              Goal Bonus: <strong className="capitalize text-slate-200">{profile.fitness_goal.replace('_', ' ')}</strong>
            </span>
          </div>

          {/* Enemy Avatar & Hit Shake */}
          <div className="my-6 flex flex-col items-center">
            <div
              className={`relative flex h-32 w-32 items-center justify-center rounded-full border-2 border-amber-400/40 bg-gradient-to-tr from-slate-800 to-slate-700 shadow-inner transition-transform duration-150 ${
                isAttacking ? 'scale-90 ring-4 ring-rose-500/60' : 'scale-100'
              }`}
            >
              <Swords className="h-14 w-14 text-amber-400" />
              <span className="absolute -bottom-2 rounded-full bg-slate-950 px-3 py-0.5 text-xs font-extrabold text-amber-300 ring-1 ring-amber-500/40">
                {profile.enemy_name}
              </span>
            </div>
          </div>

          {/* Enemy HP Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-rose-400">BOSS HP</span>
              <span className="text-slate-300">
                {profile.enemy_hp_current} / {profile.enemy_hp_max}
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-950 p-0.5 ring-1 ring-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-600 to-amber-500 transition-all duration-500"
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-sky-500/20 bg-slate-900/80 p-5 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              2.5x Stat Specialization
            </span>
            <span className="text-xs text-slate-400">No boss damage</span>
          </div>
          <p className="mb-4 text-sm text-slate-300">
            Every exercise awards balanced XP to all stats plus a{' '}
            <span className="font-bold text-sky-400">2.5x surge</span> to its primary stat.
          </p>

          {/* 5 Stat XP Progress Bars */}
          <div className="space-y-3">
            {[
              { label: 'HP (Core/Mobility)', val: profile.hp_max, xp: profile.xp_hp, icon: Heart, color: 'bg-emerald-500' },
              { label: 'Attack (Upper Body)', val: profile.attack, xp: profile.xp_attack, icon: Swords, color: 'bg-rose-500' },
              { label: 'Defense (Full Body)', val: profile.defense, xp: profile.xp_defense, icon: Shield, color: 'bg-amber-500' },
              { label: 'Speed (Lower Body)', val: profile.speed, xp: profile.xp_speed, icon: Zap, color: 'bg-sky-500' },
              { label: 'Stamina (Cardio)', val: profile.stamina, xp: profile.xp_stamina, icon: Flame, color: 'bg-purple-500' },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                      <Icon className="h-3.5 w-3.5 text-slate-400" />
                      {stat.label}
                    </span>
                    <span className="font-bold text-slate-300">
                      {stat.val} <span className="text-slate-500">({stat.xp}/100 XP)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950">
                    <div
                      className={`h-full rounded-full ${stat.color} transition-all duration-300`}
                      style={{ width: `${Math.min(100, stat.xp)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Player Status Strip */}
      <div className="mt-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4">
        <div className="mb-2 flex items-center justify-between text-xs font-bold">
          <span className="text-emerald-400">
            {profile.username} • Lv. {profile.level}
          </span>
          <span className="text-slate-300">
            HP {profile.hp_current}/{profile.hp_max}
          </span>
        </div>
        <div className="mb-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-950">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${playerHpPct}%` }}
          />
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-xl bg-slate-950/80 py-1.5">
            <div className="text-[10px] uppercase text-slate-400">ATK</div>
            <div className="text-sm font-extrabold text-rose-400">{profile.attack}</div>
          </div>
          <div className="rounded-xl bg-slate-950/80 py-1.5">
            <div className="text-[10px] uppercase text-slate-400">DEF</div>
            <div className="text-sm font-extrabold text-amber-400">{profile.defense}</div>
          </div>
          <div className="rounded-xl bg-slate-950/80 py-1.5">
            <div className="text-[10px] uppercase text-slate-400">SPD</div>
            <div className="text-sm font-extrabold text-sky-400">{profile.speed}</div>
          </div>
          <div className="rounded-xl bg-slate-950/80 py-1.5">
            <div className="text-[10px] uppercase text-slate-400">STA</div>
            <div className="text-sm font-extrabold text-purple-400">{profile.stamina}</div>
          </div>
        </div>
      </div>

      {/* Primary Action Button */}
      <button
        type="button"
        onClick={onOpenLogger}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-4 text-base font-extrabold text-slate-950 shadow-xl shadow-amber-500/20 active:scale-[0.98]"
      >
        <Swords className="h-5 w-5" />
        Log Exercise & Strike
      </button>
    </div>
  );
};