import React, { useEffect, useState } from 'react';
import { Crown, Target, LogOut, Sparkles, Compass, Trophy, Shield } from 'lucide-react';
import {
  db,
  type AvatarClass,
  type AvatarColor,
  type FitnessGoal,
  type LocalInventoryItem,
  type PlayerProfile,
} from '../db/fitquestDb';
import { PixelHeroAvatar, PixelShieldIcon, PixelSwordIcon } from './PixelArt';

interface ProfileScreenProps {
  profile: PlayerProfile;
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>;
  onSignOut: () => Promise<void>;
  onReplayTutorial: () => void;
}

const AVATAR_CLASSES: { id: AvatarClass; label: string }[] = [
  { id: 'knight', label: 'Knight' },
  { id: 'ranger', label: 'Ranger' },
  { id: 'mage', label: 'Mage' },
  { id: 'monk', label: 'Monk' },
];

const AVATAR_COLORS: { id: AvatarColor; label: string; swatch: string }[] = [
  { id: 'gold', label: 'Sun Gold', swatch: 'bg-amber-400' },
  { id: 'crimson', label: 'Crimson', swatch: 'bg-red-600' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-emerald-500' },
  { id: 'azure', label: 'Azure', swatch: 'bg-blue-600' },
  { id: 'amethyst', label: 'Amethyst', swatch: 'bg-purple-600' },
];

const GOAL_OPTIONS: { value: FitnessGoal; label: string; bonusNote: string }[] = [
  { value: 'strength', label: 'Strength & Lifts', bonusNote: '+20% XP on Upper & Full Body' },
  { value: 'weight_loss', label: 'Lose Weight', bonusNote: '+20% XP on Cardio & Full Body' },
  { value: 'endurance', label: 'Endurance & Distance', bonusNote: '+20% XP on Cardio & Lower Body' },
  { value: 'wellness', label: 'General Wellness', bonusNote: '+20% XP on Core, Cardio & Full Body' },
];

const STARTER_TITLES = [
  'Novice Adventurer',
  'Iron Apprentice',
  'Trailblazer',
  'Relentless Vanguard',
  'Oathkeeper of Iron',
  'Stridebreaker',
  'Unbroken Challenger',
  'Apex Ascendant',
  'Guild Champion',
];

const GEAR_SLOTS: {
  slot: LocalInventoryItem['slot'];
  label: string;
  emptyText: string;
}[] = [
  { slot: 'weapon', label: 'WEAPON', emptyText: 'No weapon equipped' },
  { slot: 'armor', label: 'ARMOR', emptyText: 'No armor equipped' },
  { slot: 'trinket', label: 'TRINKET', emptyText: 'No trinket equipped' },
];

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  updateProfile,
  onSignOut,
  onReplayTutorial,
}) => {
  const [totalWorkouts, setTotalWorkouts] = useState(0);
  const [equippedBySlot, setEquippedBySlot] = useState<
    Partial<Record<LocalInventoryItem['slot'], LocalInventoryItem>>
  >({});
  const [availableTitles, setAvailableTitles] = useState<string[]>(STARTER_TITLES);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProfileDetails() {
      const [count, userItems] = await Promise.all([
        db.workoutLogs.where('user_id').equals(profile.id).count(),
        db.inventory.where('user_id').equals(profile.id).toArray(),
      ]);

      if (!active) return;
      setTotalWorkouts(count);

      const slotMap: Partial<Record<LocalInventoryItem['slot'], LocalInventoryItem>> = {};
      for (const item of userItems) {
        if (item.equipped && !slotMap[item.slot]) {
          slotMap[item.slot] = item;
        }
      }
      setEquippedBySlot(slotMap);

      const mergedTitles = Array.from(
        new Set([
          ...(profile.active_title ? [profile.active_title] : []),
          ...STARTER_TITLES,
        ])
      );
      setAvailableTitles(mergedTitles);
    }
    void loadProfileDetails();
    return () => {
      active = false;
    };
  }, [profile.id, profile.active_title]);

  const handlePatch = async (patch: Partial<PlayerProfile>, label: string) => {
    await updateProfile(patch);
    setSavedNotice(label);
    setTimeout(() => setSavedNotice(null), 1800);
  };

  const activeClass = profile.avatar_class ?? 'knight';
  const activeColor = profile.avatar_color ?? 'gold';
  const activeTitle = profile.active_title ?? 'Novice Adventurer';

  const equippedItems = Object.values(equippedBySlot).filter(
    (item): item is LocalInventoryItem => Boolean(item)
  );

  // Aggregate bonuses by stat (e.g., "+12 ATK • +8 DEF")
  const bonusTotals = equippedItems.reduce<Record<string, number>>((acc, item) => {
    const key = item.bonus_stat.toUpperCase();
    acc[key] = (acc[key] ?? 0) + item.bonus_value;
    return acc;
  }, {});

  const bonusSummaryText =
    Object.keys(bonusTotals).length > 0
      ? Object.entries(bonusTotals)
          .map(([stat, val]) => `+${val} ${stat}`)
          .join(' • ')
      : 'NO ACTIVE GEAR BONUSES';

  return (
    <div className="min-h-full space-y-5 px-4 pb-28 pt-4 text-slate-100">
      {/* Hero Banner Card */}
      <div className="rpg-window p-4">
        <div className="flex items-center gap-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center border-2 border-amber-300/70 bg-slate-950">
            <PixelHeroAvatar
              avatarClass={activeClass}
              avatarColor={activeColor}
              className="h-20 w-20 animate-pixel-bob"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate font-pixel-title text-xs text-amber-300">
              {profile.username}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-base font-bold text-amber-100">
              <Crown className="h-4 w-4 shrink-0 text-amber-300" />
              <span className="truncate">{activeTitle}</span>
            </div>
            <div className="mt-1.5 inline-block border border-emerald-400/50 bg-emerald-950/90 px-2 py-0.5 font-pixel-title text-[9px] text-emerald-300">
              LEVEL {profile.level} • {activeClass.toUpperCase()}
            </div>
          </div>
        </div>

        {savedNotice && (
          <div className="mt-3 border border-emerald-400/60 bg-emerald-950/90 px-2.5 py-1 text-center font-pixel-title text-[8px] text-emerald-300">
            {savedNotice}
          </div>
        )}
      </div>

      {/* Equipped Weapon, Armor & Trinket Loadout */}
      <div className="rpg-window-steel space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300">
            <Shield className="h-4 w-4" />
            <span>EQUIPPED LOADOUT</span>
          </div>
          <span className="font-pixel-title text-[8px] text-emerald-300">
            {bonusSummaryText}
          </span>
        </div>

        <div className="space-y-2">
          {GEAR_SLOTS.map(({ slot, label, emptyText }) => {
            const equipped = equippedBySlot[slot];
            return (
              <div
                key={slot}
                className="flex items-center justify-between gap-3 border-2 border-slate-700 bg-slate-950 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-slate-600 bg-slate-900">
                    {slot === 'weapon' ? (
                      <PixelSwordIcon className="h-5 w-5" />
                    ) : (
                      <PixelShieldIcon className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-pixel-title text-[8px] text-slate-400">
                      {label}
                    </div>
                    <div className="truncate text-base font-bold text-white">
                      {equipped ? equipped.item_name : emptyText}
                    </div>
                  </div>
                </div>

                {equipped ? (
                  <span className="shrink-0 border border-emerald-400/50 bg-emerald-950/90 px-2 py-1 font-pixel-title text-[8px] text-emerald-300">
                    +{equipped.bonus_value} {equipped.bonus_stat.toUpperCase()}
                  </span>
                ) : (
                  <span className="shrink-0 font-pixel-title text-[8px] text-slate-500">
                    —
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Appearance Customizer */}
      <div data-tutorial="hero-appearance" className="rpg-window-steel space-y-3 p-4">
        <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300">
          <Sparkles className="h-4 w-4" />
          <span>HERO APPEARANCE</span>
        </div>

        <div>
          <div className="mb-1.5 font-pixel-title text-[8px] text-slate-300">CLASS SPRITE</div>
          <div className="grid grid-cols-4 gap-1.5">
            {AVATAR_CLASSES.map((cls) => (
              <button
                key={cls.id}
                type="button"
                onClick={() =>
                  void handlePatch({ avatar_class: cls.id }, `CLASS: ${cls.label.toUpperCase()}`)
                }
                className={`border-2 py-2 font-pixel-title text-[8px] uppercase transition ${
                  activeClass === cls.id
                    ? 'border-amber-200 bg-amber-500 text-slate-950'
                    : 'border-slate-600 bg-slate-950 text-slate-300'
                }`}
              >
                {cls.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 font-pixel-title text-[8px] text-slate-300">ARMOR CREST COLOR</div>
          <div className="grid grid-cols-5 gap-2">
            {AVATAR_COLORS.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() =>
                  void handlePatch({ avatar_color: col.id }, `CREST: ${col.label.toUpperCase()}`)
                }
                aria-label={col.label}
                className={`flex flex-col items-center gap-1 border-2 p-1.5 transition ${
                  activeColor === col.id
                    ? 'border-amber-300 bg-slate-800'
                    : 'border-slate-700 bg-slate-950'
                }`}
              >
                <span className={`h-4 w-4 border border-black ${col.swatch}`} />
                <span className="text-[11px] font-bold text-slate-200">
                  {col.label.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Full Attribute & Adventure Record */}
      <div className="rpg-window-steel space-y-3 p-4">
        <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300">
          <Trophy className="h-4 w-4" />
          <span>ATTRIBUTES & CHRONICLE</span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 text-center">
          {[
            { label: 'HP', val: profile.hp_max, color: 'text-emerald-300' },
            { label: 'ATK', val: profile.attack, color: 'text-rose-400' },
            { label: 'DEF', val: profile.defense, color: 'text-amber-300' },
            { label: 'SPD', val: profile.speed, color: 'text-sky-400' },
            { label: 'STA', val: profile.stamina, color: 'text-purple-400' },
          ].map((stat) => (
            <div key={stat.label} className="border-2 border-slate-600 bg-slate-950 py-2">
              <div className="font-pixel-title text-[8px] text-slate-400">{stat.label}</div>
              <div className={`mt-1 font-pixel-title text-[10px] ${stat.color}`}>
                {stat.val}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="flex items-center gap-2.5 border-2 border-slate-700 bg-slate-950 p-2.5">
            <Compass className="h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <div className="font-pixel-title text-[8px] text-slate-400">DISTANCE</div>
              <div className="font-pixel-title text-[10px] text-white">
                {Number(profile.total_distance_km).toFixed(1)} KM
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 border-2 border-slate-700 bg-slate-950 p-2.5">
            <Trophy className="h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <div className="font-pixel-title text-[8px] text-slate-400">QUEST SETS</div>
              <div className="font-pixel-title text-[10px] text-white">
                {totalWorkouts} LOGGED
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Title Selector */}
      <div className="rpg-window-steel space-y-2.5 p-4">
        <label
          htmlFor="title-select"
          className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300"
        >
          <Crown className="h-4 w-4" />
          <span>EQUIPPED GUILD TITLE</span>
        </label>
        <select
          id="title-select"
          value={activeTitle}
          onChange={(e) =>
            void handlePatch({ active_title: e.target.value }, 'GUILD TITLE UPDATED')
          }
          className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg font-bold text-amber-200 focus:border-amber-400 focus:outline-none"
        >
          {availableTitles.map((title) => (
            <option key={title} value={title}>
              {title}
            </option>
          ))}
        </select>
      </div>

      {/* Primary Fitness Goal Switcher */}
      <div className="rpg-window-steel space-y-2.5 p-4">
        <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300">
          <Target className="h-4 w-4" />
          <span>PRIMARY FITNESS FOCUS</span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {GOAL_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                void handlePatch({ fitness_goal: opt.value }, 'FITNESS FOCUS UPDATED')
              }
              className={`border-2 px-3 py-2 text-left transition ${
                profile.fitness_goal === opt.value
                  ? 'border-amber-300 bg-amber-500/20 text-white'
                  : 'border-slate-700 bg-slate-950 text-slate-400'
              }`}
            >
              <div className="font-pixel-title text-[9px] text-amber-200">{opt.label}</div>
              <div className="mt-0.5 text-base text-slate-300">{opt.bonusNote}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Replay Guided Tutorial */}
      <button
        type="button"
        onClick={onReplayTutorial}
        className="rpg-btn-gold flex w-full items-center justify-center gap-2 py-3.5"
      >
        <Sparkles className="h-4 w-4" />
        <span>REPLAY REALM TUTORIAL</span>
      </button>

      {/* Sign Out */}
      <button
        type="button"
        onClick={() => void onSignOut()}
        className="rpg-btn-crimson flex w-full items-center justify-center gap-2 py-3.5"
      >
        <LogOut className="h-4 w-4" />
        <span>LEAVE REALM (SIGN OUT)</span>
      </button>
    </div>
  );
};