import React, { useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Target,
  LogOut,
  Compass,
  Trophy,
  Shield,
  ScrollText,
  ChevronRight,
  X,
  Flame,
  Coins,
} from 'lucide-react';
import {
  db,
  type AvatarClass,
  type AvatarColor,
  type ExerciseCategory,
  type FitnessGoal,
  type LocalInventoryItem,
  type LocalWorkoutLog,
  type PlayerProfile,
} from '../db/fitquestDb';
import { pullRemoteWorkoutLogs } from '../lib/syncWorkoutLogs';
import {
  formatDistance,
  formatWeight,
  getUnitPreferences,
  kmToDisplay,
  setUnitPreferences,
  UNIT_PREFS_CHANGE_EVENT,
  type UnitPreferences,
} from '../lib/units';
import {
  PixelHeroAvatar,
  PixelShieldIcon,
  PixelSwordIcon,
  type AvatarBodyType,
  type AvatarHairStyle,
  type AvatarSkinTone,
} from './PixelArt';

export type HeroBodyType = AvatarBodyType;
export type HeroSkinTone = AvatarSkinTone;
export type HeroHairStyle = AvatarHairStyle;

interface ProfileScreenProps {
  profile: PlayerProfile;
  onUpdateProfile: (updates: Partial<PlayerProfile>) => Promise<void>;
  onRestartTutorial: () => void;
  onSignOut: () => Promise<void>;
}

const AVATAR_CLASSES: { id: AvatarClass; label: string }[] = [
  { id: 'knight', label: 'KNIGHT' },
  { id: 'ranger', label: 'RANGER' },
  { id: 'mage', label: 'MAGE' },
  { id: 'monk', label: 'MONK' },
];

const AVATAR_COLORS: { id: AvatarColor; label: string; swatch: string }[] = [
  { id: 'gold', label: 'GOLD', swatch: 'bg-amber-400' },
  { id: 'crimson', label: 'CRIMSON', swatch: 'bg-rose-600' },
  { id: 'emerald', label: 'EMERALD', swatch: 'bg-emerald-600' },
  { id: 'azure', label: 'AZURE', swatch: 'bg-sky-500' },
  { id: 'amethyst', label: 'AMETHYST', swatch: 'bg-purple-600' },
];

const BODY_TYPES: { id: HeroBodyType; label: string }[] = [
  { id: 'male', label: 'MALE' },
  { id: 'female', label: 'FEMALE' },
];

const SKIN_TONES: { id: HeroSkinTone; swatch: string }[] = [
  { id: 'porcelain', swatch: 'bg-[#fce4d6]' },
  { id: 'warm_fair', swatch: 'bg-[#fed7aa]' },
  { id: 'olive', swatch: 'bg-[#c59462]' },
  { id: 'bronze', swatch: 'bg-[#8d5524]' },
  { id: 'deep', swatch: 'bg-[#4a2c18]' },
];

const HAIR_STYLES: { id: HeroHairStyle; label: string }[] = [
  { id: 'crested', label: 'CRESTED' },
  { id: 'flowing', label: 'FLOWING' },
  { id: 'cropped', label: 'CROPPED' },
  { id: 'hooded', label: 'HOODED' },
];

const FITNESS_GOALS: { id: FitnessGoal; label: string; desc: string }[] = [
  { id: 'strength', label: 'STRENGTH', desc: 'Heavy lifting & progressive overload' },
  { id: 'endurance', label: 'ENDURANCE', desc: 'Cardio stamina & sustained output' },
  { id: 'weight_loss', label: 'WEIGHT LOSS', desc: 'High-burn sessions & active calorie pace' },
  { id: 'wellness', label: 'WELLNESS', desc: 'Balanced health, mobility & consistency' },
];

const CATEGORY_FILTERS: { id: 'all' | ExerciseCategory; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'upper', label: 'UPPER' },
  { id: 'lower', label: 'LOWER' },
  { id: 'cardio', label: 'CARDIO' },
  { id: 'core_mobility', label: 'CORE' },
  { id: 'full_body', label: 'FULL' },
];

function formatLogDate(isoOrDate?: string): string {
  if (!isoOrDate) return 'RECENT';
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function formatEffortSummary(entry: LocalWorkoutLog, units: UnitPreferences): string {
  const parts: string[] = [];

  if (entry.category === 'cardio') {
    const mins =
      typeof entry.reps === 'number' && entry.reps > 0
        ? entry.reps
        : entry.volume_or_duration;
    if (mins > 0) {
      parts.push(`${mins} MIN`);
    }
    if (entry.distance_km > 0) {
      const dist = kmToDisplay(Number(entry.distance_km), units.distanceUnit);
      parts.push(`${dist.toFixed(1)} ${units.distanceUnit.toUpperCase()}`);
      if (mins > 0 && dist > 0) {
        parts.push(`${(mins / dist).toFixed(2)} MIN/${units.distanceUnit.toUpperCase()}`);
      }
    }
  } else {
    if (typeof entry.weight === 'number' && entry.weight > 0) {
      parts.push(formatWeight(entry.weight, units.weightUnit, 1));
    }
    if (typeof entry.reps === 'number' && entry.reps > 0) {
      parts.push(`${entry.reps} REPS`);
    }
    if (parts.length === 0 && entry.volume_or_duration > 0) {
      parts.push(`${entry.volume_or_duration} TOTAL`);
    }
    if (entry.distance_km > 0) {
      parts.push(formatDistance(Number(entry.distance_km), units.distanceUnit, 1));
    }
  }

  return parts.length > 0 ? parts.join(' • ') : 'SESSION LOGGED';
}

function getLogStableKey(entry: LocalWorkoutLog): string {
  if (entry.local_id !== undefined) return `local-${entry.local_id}`;
  if (entry.remote_id) return `remote-${entry.remote_id}`;
  return `${entry.created_at}|${entry.exercise_name.trim().toLowerCase()}|${entry.volume_or_duration}`;
}

function getPersonalBestLogKeys(logs: LocalWorkoutLog[]): Set<string> {
  const pbKeys = new Set<string>();
  const chronological = [...logs].sort((a, b) =>
    (a.created_at ?? '').localeCompare(b.created_at ?? '')
  );

  const byExercise = new Map<
    string,
    {
      count: number;
      maxWeight: number;
      maxReps: number;
      maxVolume: number;
      maxDistance: number;
      bestPace: number;
    }
  >();

  for (const entry of chronological) {
    const key = getLogStableKey(entry);
    const nameKey = entry.exercise_name.trim().toLowerCase();
    const record = byExercise.get(nameKey) ?? {
      count: 0,
      maxWeight: 0,
      maxReps: 0,
      maxVolume: 0,
      maxDistance: 0,
      bestPace: Infinity,
    };

    const weightVal = typeof entry.weight === 'number' ? entry.weight : 0;
    const repsVal = typeof entry.reps === 'number' ? entry.reps : 0;
    const volumeVal = Number(entry.volume_or_duration) || 0;
    const distVal = Number(entry.distance_km) || 0;
    const cardioMins =
      entry.category === 'cardio' ? (repsVal > 0 ? repsVal : volumeVal) : 0;
    const paceVal =
      entry.category === 'cardio' && distVal > 0 && cardioMins > 0
        ? cardioMins / distVal
        : Infinity;

    let achievedPb = Boolean(entry.is_pr);

    if (record.count > 0) {
      if (entry.category === 'cardio') {
        if (record.maxDistance > 0 && distVal > record.maxDistance) achievedPb = true;
        if (Number.isFinite(record.bestPace) && paceVal < record.bestPace) achievedPb = true;
        if (record.maxVolume > 0 && cardioMins > record.maxVolume) achievedPb = true;
      } else {
        if (record.maxWeight > 0 && weightVal > record.maxWeight) achievedPb = true;
        if (record.maxReps > 0 && repsVal > record.maxReps) achievedPb = true;
        if (record.maxVolume > 0 && volumeVal > record.maxVolume) achievedPb = true;
        if (record.maxDistance > 0 && distVal > record.maxDistance) achievedPb = true;
      }
    }

    if (achievedPb) {
      pbKeys.add(key);
    }

    record.count += 1;
    if (weightVal > record.maxWeight) record.maxWeight = weightVal;
    if (repsVal > record.maxReps) record.maxReps = repsVal;
    const effectiveEffort = entry.category === 'cardio' ? cardioMins : volumeVal;
    if (effectiveEffort > record.maxVolume) {
      record.maxVolume = effectiveEffort;
    }
    if (distVal > record.maxDistance) record.maxDistance = distVal;
    if (paceVal < record.bestPace) record.bestPace = paceVal;

    byExercise.set(nameKey, record);
  }

  return pbKeys;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  onUpdateProfile,
  onRestartTutorial,
  onSignOut,
}) => {
  const extProfile = profile as PlayerProfile & {
    body_type?: HeroBodyType;
    skin_tone?: HeroSkinTone;
    hair_style?: HeroHairStyle;
  };

  const [unitPrefs, setUnitPrefs] = useState<UnitPreferences>(() => getUnitPreferences());
  const [equippedGear, setEquippedGear] = useState<LocalInventoryItem[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<LocalWorkoutLog[]>([]);
  const [savingField, setSavingField] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | ExerciseCategory>('all');
  const [bodyType, setBodyType] = useState<HeroBodyType>(extProfile.body_type ?? 'male');
  const [skinTone, setSkinTone] = useState<HeroSkinTone>(extProfile.skin_tone ?? 'warm_fair');
  const [hairStyle, setHairStyle] = useState<HeroHairStyle>(extProfile.hair_style ?? 'crested');

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<UnitPreferences>).detail;
      if (detail) setUnitPrefs(detail);
    };
    window.addEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
  }, []);

  useEffect(() => {
    setBodyType(extProfile.body_type ?? 'male');
    setSkinTone(extProfile.skin_tone ?? 'warm_fair');
    setHairStyle(extProfile.hair_style ?? 'crested');
  }, [extProfile.body_type, extProfile.skin_tone, extProfile.hair_style]);

  useEffect(() => {
    let active = true;

    async function loadProfileDetails() {
      await pullRemoteWorkoutLogs(profile.id);

      const [userLogs, userItems] = await Promise.all([
        db.workoutLogs.where('user_id').equals(profile.id).toArray(),
        db.inventory.where('user_id').equals(profile.id).toArray(),
      ]);

      if (!active) return;

      const sortedLogs = [...userLogs].sort((a, b) =>
        (b.created_at ?? '').localeCompare(a.created_at ?? '')
      );
      setWorkoutLogs(sortedLogs);

      const bySlot = new Map<string, LocalInventoryItem>();
      for (const item of userItems) {
        if (item.equipped) {
          bySlot.set(item.slot, item);
        }
      }
      setEquippedGear(Array.from(bySlot.values()));
    }

    loadProfileDetails();
    return () => {
      active = false;
    };
  }, [profile.id]);

  const handleFieldUpdate = async (
    key: string,
    updates: Partial<PlayerProfile> & {
      body_type?: HeroBodyType;
      skin_tone?: HeroSkinTone;
      hair_style?: HeroHairStyle;
    }
  ) => {
    if (updates.body_type) setBodyType(updates.body_type);
    if (updates.skin_tone) setSkinTone(updates.skin_tone);
    if (updates.hair_style) setHairStyle(updates.hair_style);

    setSavingField(key);
    try {
      await onUpdateProfile(updates as Partial<PlayerProfile>);
    } finally {
      setSavingField(null);
    }
  };

  const activeAvatarClass: AvatarClass = profile.avatar_class ?? 'knight';
  const activeAvatarColor: AvatarColor = profile.avatar_color ?? 'gold';
  const activeTitle = profile.active_title || 'Novice Adventurer';

  const titles: string[] = [
    'Novice Adventurer',
    ...(activeTitle !== 'Novice Adventurer' ? [activeTitle] : []),
  ];

  const totalGearBonus = equippedGear.reduce(
    (sum, item) => sum + (item.bonus_value || 0),
    0
  );

  const pbLogKeys = useMemo(
    () => getPersonalBestLogKeys(workoutLogs),
    [workoutLogs]
  );

  const filteredLogs =
    historyFilter === 'all'
      ? workoutLogs
      : workoutLogs.filter((entry) => entry.category === historyFilter);

  const equippedWeapon = useMemo(
    () => equippedGear.find((item) => item.slot === 'weapon') ?? null,
    [equippedGear]
  );
  const equippedArmor = useMemo(
    () => equippedGear.find((item) => item.slot === 'armor') ?? null,
    [equippedGear]
  );

  return (
    <div
      className="space-y-4 px-4 pt-4 pb-28 scroll-pb-28"
      style={{
        paddingBottom: 'calc(7rem + env(safe-area-inset-bottom))',
        scrollPaddingBottom: 'calc(7rem + env(safe-area-inset-bottom))',
      }}
    >
      {/* Hero Banner, Core Stats & Appearance */}
      <div
        data-tutorial="hero-appearance"
        className="rpg-window space-y-4 p-4 text-slate-100"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center border-2 border-amber-300 bg-slate-950">
            <PixelHeroAvatar
              avatarClass={activeAvatarClass}
              avatarColor={activeAvatarColor}
              bodyType={bodyType}
              skinTone={skinTone}
              hairStyle={hairStyle}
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
            <div className="flex items-center gap-2">
              <h2 className="truncate font-pixel-title text-xs text-amber-200">
                {profile.username.toUpperCase()}
              </h2>
              <span className="shrink-0 border border-amber-400/70 bg-amber-950 px-1.5 py-0.5 font-pixel-title text-[8px] text-amber-300">
                LV.{profile.level}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1.5 text-sm text-amber-300">
              <Crown className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{activeTitle}</span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2.5 font-pixel-title text-[8px] text-slate-300">
              <span>{workoutLogs.length} WORKOUTS</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Coins className="h-3 w-3" />
                <span>{Number(profile.gold ?? 0)}G</span>
              </span>
              <span>•</span>
              <span>
                {formatDistance(
                  Number(profile.total_distance_km || 0),
                  unitPrefs.distanceUnit,
                  1
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Core Stats Row */}
        <div className="grid grid-cols-5 gap-1.5 text-center">
          {(
            [
              { label: 'ATK', val: profile.attack },
              { label: 'DEF', val: profile.defense },
              { label: 'STA', val: profile.stamina },
              { label: 'SPD', val: profile.speed },
              { label: 'HP', val: profile.hp_max },
            ] as const
          ).map((stat) => (
            <div
              key={stat.label}
              className="border-2 border-slate-700 bg-slate-950 px-1 py-2"
            >
              <div className="font-pixel-title text-[7px] text-slate-400">
                {stat.label}
              </div>
              <div className="mt-1 font-pixel-title text-[10px] text-white">
                {stat.val}
              </div>
            </div>
          ))}
        </div>

        {/* Class Selector */}
        <div>
          <label className="mb-1.5 block font-pixel-title text-[8px] text-amber-300">
            HERO CLASS
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {AVATAR_CLASSES.map((cls) => {
              const selected = activeAvatarClass === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  disabled={savingField === 'avatar_class'}
                  onClick={() =>
                    handleFieldUpdate('avatar_class', { avatar_class: cls.id })
                  }
                  className={`border-2 py-2 font-pixel-title text-[8px] transition ${
                    selected
                      ? 'border-amber-200 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  {cls.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body Type Selector */}
        <div>
          <label className="mb-1.5 block font-pixel-title text-[8px] text-amber-300">
            BODY TYPE
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {BODY_TYPES.map((bt) => {
              const selected = bodyType === bt.id;
              return (
                <button
                  key={bt.id}
                  type="button"
                  disabled={savingField === 'body_type'}
                  onClick={() =>
                    handleFieldUpdate('body_type', { body_type: bt.id })
                  }
                  className={`border-2 py-2 font-pixel-title text-[8px] transition ${
                    selected
                      ? 'border-amber-200 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  {bt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Skin Tone Selector */}
        <div>
          <label className="mb-1.5 block font-pixel-title text-[8px] text-amber-300">
            SKIN TONE
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {SKIN_TONES.map((tone) => {
              const selected = skinTone === tone.id;
              return (
                <button
                  key={tone.id}
                  type="button"
                  disabled={savingField === 'skin_tone'}
                  aria-label={tone.id.replace('_', ' ')}
                  onClick={() =>
                    handleFieldUpdate('skin_tone', { skin_tone: tone.id })
                  }
                  className={`flex items-center justify-center border-2 py-2 transition ${
                    selected
                      ? 'border-amber-200 bg-slate-800'
                      : 'border-slate-700 bg-slate-950 hover:border-slate-500'
                  }`}
                >
                  <span className={`h-4 w-4 border border-white/60 ${tone.swatch}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Hair / Helm Style Selector */}
        <div>
          <label className="mb-1.5 block font-pixel-title text-[8px] text-amber-300">
            HAIR &amp; HELM STYLE
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {HAIR_STYLES.map((style) => {
              const selected = hairStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  disabled={savingField === 'hair_style'}
                  onClick={() =>
                    handleFieldUpdate('hair_style', { hair_style: style.id })
                  }
                  className={`border-2 py-2 font-pixel-title text-[8px] transition ${
                    selected
                      ? 'border-amber-200 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  {style.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Armor Crest Color */}
        <div>
          <label className="mb-1.5 block font-pixel-title text-[8px] text-amber-300">
            ARMOR CREST COLOR
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {AVATAR_COLORS.map((col) => {
              const selected = activeAvatarColor === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  disabled={savingField === 'avatar_color'}
                  onClick={() =>
                    handleFieldUpdate('avatar_color', { avatar_color: col.id })
                  }
                  className={`flex flex-col items-center gap-1 border-2 py-1.5 font-pixel-title text-[7px] transition ${
                    selected
                      ? 'border-amber-200 bg-slate-800 text-amber-200'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <span className={`h-3.5 w-3.5 border border-white/60 ${col.swatch}`} />
                  <span>{col.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Equipped Loadout Summary */}
      <div className="rpg-window-steel space-y-2.5 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300">
            <Shield className="h-4 w-4" />
            <span>EQUIPPED LOADOUT</span>
          </div>
          <span className="font-pixel-title text-[8px] text-emerald-300">
            +{totalGearBonus} TOTAL BONUS
          </span>
        </div>

        {equippedGear.length === 0 ? (
          <div className="border-2 border-slate-700 bg-slate-950 px-3 py-3 text-base text-slate-400">
            No gear equipped yet. Visit the GEAR tab to equip relics won in battle.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {equippedGear.map((item) => (
              <div
                key={`${item.slot}-${item.local_id ?? item.item_name}`}
                className="flex items-center justify-between border-2 border-slate-700 bg-slate-950 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.slot === 'weapon' ? (
                    <PixelSwordIcon className="h-4 w-4 shrink-0 text-amber-300" />
                  ) : (
                    <PixelShieldIcon className="h-4 w-4 shrink-0 text-sky-300" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold text-white">
                      {item.item_name}
                    </div>
                    <div className="font-pixel-title text-[7px] uppercase text-slate-400">
                      {item.slot} • {item.rarity}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 font-pixel-title text-[8px] text-emerald-300">
                  +{item.bonus_value} {item.bonus_stat.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Exercise Chronicle */}
      <div className="rpg-window-steel space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300">
            <ScrollText className="h-4 w-4" />
            <span>RECENT EXERCISES</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setHistoryFilter('all');
              setHistoryOpen(true);
            }}
            className="flex items-center gap-0.5 border border-amber-300/60 bg-slate-900 px-2 py-1 font-pixel-title text-[8px] text-amber-200 hover:border-amber-200"
          >
            <span>ALL ({workoutLogs.length})</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        {workoutLogs.length === 0 ? (
          <div className="border-2 border-slate-700 bg-slate-950 px-3 py-4 text-center text-base text-slate-400">
            No exercises logged yet. Log a workout to record your first battle entry.
          </div>
        ) : (
          <div className="space-y-2">
            {workoutLogs.slice(0, 5).map((entry, idx) => {
              const stableKey = getLogStableKey(entry);
              const isPb = pbLogKeys.has(stableKey);

              return (
                <div
                  key={`${stableKey}-${idx}`}
                  className="flex items-center justify-between gap-3 border-2 border-slate-700 bg-slate-950 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-base font-bold text-white">
                        {entry.exercise_name}
                      </span>
                      {isPb && (
                        <span className="inline-flex shrink-0 items-center gap-1 border border-emerald-300/80 bg-emerald-950/90 px-1.5 py-0.5 font-pixel-title text-[7px] text-emerald-300">
                          <Trophy className="h-2.5 w-2.5" />
                          <span>PB</span>
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-sm text-slate-300">
                      {formatEffortSummary(entry, unitPrefs)}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="font-pixel-title text-[8px] text-emerald-300">
                      +{entry.xp_earned} XP
                    </div>
                    <div className="mt-0.5 font-pixel-title text-[7px] text-slate-400">
                      {formatLogDate(entry.created_at)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Guild Titles, Units & Training Focus */}
      <div className="rpg-window-steel space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block font-pixel-title text-[8px] text-amber-300">
              WEIGHT UNIT
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['lbs', 'kg'] as const).map((u) => {
                const active = unitPrefs.weightUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => {
                      const next = { ...unitPrefs, weightUnit: u };
                      setUnitPrefs(next);
                      setUnitPreferences(next);
                    }}
                    className={`border-2 py-2 font-pixel-title text-[8px] transition ${
                      active
                        ? 'border-amber-200 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    {u.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-pixel-title text-[8px] text-amber-300">
              DISTANCE UNIT
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['mi', 'km'] as const).map((u) => {
                const active = unitPrefs.distanceUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => {
                      const next = { ...unitPrefs, distanceUnit: u };
                      setUnitPrefs(next);
                      setUnitPreferences(next);
                    }}
                    className={`border-2 py-2 font-pixel-title text-[8px] transition ${
                      active
                        ? 'border-amber-200 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    {u.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 font-pixel-title text-[8px] text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            <span>ACTIVE GUILD TITLE</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {titles.map((title: string) => {
              const active = activeTitle === title;
              return (
                <button
                  key={title}
                  type="button"
                  disabled={savingField === 'active_title'}
                  onClick={() =>
                    handleFieldUpdate('active_title', { active_title: title })
                  }
                  className={`border-2 px-2.5 py-1.5 font-pixel-title text-[8px] transition ${
                    active
                      ? 'border-amber-200 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  {title.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 font-pixel-title text-[8px] text-amber-300">
            <Target className="h-3.5 w-3.5" />
            <span>TRAINING FOCUS</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {FITNESS_GOALS.map((goal) => {
              const active = profile.fitness_goal === goal.id;
              return (
                <button
                  key={goal.id}
                  type="button"
                  disabled={savingField === 'fitness_goal'}
                  onClick={() =>
                    handleFieldUpdate('fitness_goal', { fitness_goal: goal.id })
                  }
                  className={`border-2 p-2.5 text-left transition ${
                    active
                      ? 'border-amber-200 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <div className="font-pixel-title text-[8px]">{goal.label}</div>
                  <div
                    className={`mt-1 text-sm leading-tight ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {goal.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tutorial Replay & Sign Out */}
      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={onRestartTutorial}
          className="rpg-btn-gold flex w-full items-center justify-center gap-2 py-3 text-[9px]"
        >
          <Compass className="h-4 w-4" />
          <span>REPLAY REALM TUTORIAL</span>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center justify-center gap-2 border-2 border-rose-500/70 bg-rose-950/60 py-3 font-pixel-title text-[9px] text-rose-200 transition-all duration-75 hover:bg-rose-900/70 active:translate-y-0.5 active:border-rose-400 active:bg-rose-950/90 active:shadow-inner"
        >
          <LogOut className="h-4 w-4" />
          <span>SIGN OUT OF REALM</span>
        </button>
      </div>

      {/* Full Exercise History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/90 sm:items-center">
          <div
            className="rpg-window flex max-h-[85vh] w-full max-w-md flex-col p-4 text-slate-100"
            style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
          >
            <div className="mb-3 flex shrink-0 items-center justify-between gap-2 border-b-2 border-slate-700 pb-2.5">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-300" />
                <h3 className="font-pixel-title text-[10px] text-amber-300">
                  FULL EXERCISE LOG ({filteredLogs.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close exercise history"
                className="border border-slate-500 bg-slate-900 px-2 py-1 font-pixel-title text-[8px] text-slate-200 hover:text-white"
              >
                CLOSE <X className="inline h-3 w-3" />
              </button>
            </div>

            {/* Category Filter Pills */}
            <div className="mb-3 flex min-h-[42px] shrink-0 items-center gap-1.5 overflow-x-auto pb-1.5">
              {CATEGORY_FILTERS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setHistoryFilter(pill.id)}
                  className={`shrink-0 border-2 px-2.5 py-2 font-pixel-title text-[8px] leading-none transition ${
                    historyFilter === pill.id
                      ? 'border-amber-200 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-950 text-slate-300'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Scrollable All-Time Entries */}
            <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
              {filteredLogs.length === 0 ? (
                <div className="border-2 border-slate-700 bg-slate-950 px-3 py-6 text-center text-base text-slate-400">
                  No exercises match this category yet.
                </div>
              ) : (
                filteredLogs.map((entry, idx) => {
                  const stableKey = getLogStableKey(entry);
                  const isPb = pbLogKeys.has(stableKey);

                  return (
                    <div
                      key={`${stableKey}-${idx}`}
                      className="border-2 border-slate-700 bg-slate-950 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-white">
                              {entry.exercise_name}
                            </span>
                            {isPb && (
                              <span className="inline-flex shrink-0 items-center gap-1 border border-emerald-300/80 bg-emerald-950/90 px-1.5 py-0.5 font-pixel-title text-[7px] text-emerald-300">
                                <Trophy className="h-2.5 w-2.5" />
                                <span>PB</span>
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-pixel-title text-[7px] uppercase text-amber-200/80">
                            {entry.category.replace('_', ' ')} • {formatLogDate(entry.created_at)}
                          </div>
                        </div>

                        <div className="text-right font-pixel-title text-[8px] text-emerald-300">
                          +{entry.xp_earned} XP
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-1.5 text-sm text-slate-300">
                        <span>{formatEffortSummary(entry, unitPrefs)}</span>
                        {entry.damage_dealt > 0 && (
                          <span className="font-pixel-title text-[8px] text-rose-300">
                            {entry.damage_dealt} DMG
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};