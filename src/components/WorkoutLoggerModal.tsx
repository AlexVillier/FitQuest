import React, { useCallback, useEffect, useState } from 'react';
import { X, Trophy, Sparkles, Compass, Plus, ListFilter, Trash2, Coins } from 'lucide-react';
import type { ExerciseCategory, LocalExercisePreset } from '../db/fitquestDb';
import type { CombatOutcome, LogWorkoutParams } from '../hooks/useWorkoutLogger';
import {
  deleteExercisePreset,
  getCategoryPresets,
  syncExercisePresets,
  upsertExercisePreset,
} from '../lib/exercisePresets';
import {
  displayToKm,
  displayToLbs,
  getUnitPreferences,
  kmToDisplay,
  lbsToDisplay,
  UNIT_PREFS_CHANGE_EVENT,
  type UnitPreferences,
} from '../lib/units';
import { PixelSwordIcon } from './PixelArt';

interface WorkoutLoggerModalProps {
  isOpen: boolean;
  userId?: string;
  onClose: () => void;
  onSubmit: (params: LogWorkoutParams) => Promise<CombatOutcome | null>;
  loading: boolean;
  outcome: CombatOutcome | null;
  onClearOutcome: () => void;
}

const CATEGORIES: {
  id: ExerciseCategory;
  label: string;
  statTag: string;
  placeholder: string;
  presets: string[];
}[] = [
  {
    id: 'upper',
    label: 'Upper Body',
    statTag: '+ATK',
    placeholder: 'e.g., Bench Press, Pull-Ups',
    presets: ['Bench Press', 'Overhead Press', 'Barbell Row', 'Push-Ups'],
  },
  {
    id: 'lower',
    label: 'Lower Body',
    statTag: '+SPD',
    placeholder: 'e.g., Back Squat, Lunges',
    presets: ['Back Squat', 'Romanian Deadlift', 'Walking Lunges', 'Box Jumps'],
  },
  {
    id: 'cardio',
    label: 'Cardio',
    statTag: '+STA',
    placeholder: 'e.g., Outdoor Run, Swim',
    presets: ['Outdoor Run', 'Cycling', 'Swimming', 'Rowing'],
  },
  {
    id: 'full_body',
    label: 'Full Body',
    statTag: '+DEF',
    placeholder: 'e.g., Deadlift, Kettlebell Swings',
    presets: ['Deadlift', 'Kettlebell Swings', 'Thrusters', 'Farmers Carry'],
  },
  {
    id: 'core_mobility',
    label: 'Core / Mobility',
    statTag: '+HP',
    placeholder: 'e.g., Plank, Yoga Flow',
    presets: ['Plank Hold', 'Yoga Flow', 'Hanging Leg Raises', 'Mobility Stretch'],
  },
];

export const WorkoutLoggerModal: React.FC<WorkoutLoggerModalProps> = ({
  isOpen,
  userId = 'default_user',
  onClose,
  onSubmit,
  loading,
  outcome,
  onClearOutcome,
}) => {
  const [unitPrefs, setUnitPrefs] = useState<UnitPreferences>(() => getUnitPreferences());
  const [category, setCategory] = useState<ExerciseCategory>('upper');
  const [presets, setPresets] = useState<LocalExercisePreset[]>([]);
  const [isNewMode, setIsNewMode] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [presetPendingDelete, setPresetPendingDelete] =
    useState<LocalExercisePreset | null>(null);
  const [deletingPreset, setDeletingPreset] = useState(false);

  const [exerciseName, setExerciseName] = useState('Bench Press');
  const [weightOrIntensity, setWeightOrIntensity] = useState('135');
  const [repsOrMinutes, setRepsOrMinutes] = useState('10');
  const [distanceKm, setDistanceKm] = useState('');

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<UnitPreferences>).detail;
      if (detail) setUnitPrefs(detail);
    };
    window.addEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
  }, []);

  const applyPresetToForm = useCallback(
    (preset: LocalExercisePreset) => {
      setIsNewMode(false);
      setExerciseName(preset.exercise_name);

      if (preset.category === 'cardio') {
        setWeightOrIntensity(String(preset.weight_or_intensity || 1));
      } else {
        const displayWeight = Number(
          lbsToDisplay(preset.weight_or_intensity || 1, unitPrefs.weightUnit).toFixed(1)
        );
        setWeightOrIntensity(String(displayWeight || 1));
      }

      setRepsOrMinutes(String(preset.reps_or_minutes || 1));

      if (preset.distance_km > 0) {
        const displayDist = Number(
          kmToDisplay(preset.distance_km, unitPrefs.distanceUnit).toFixed(2)
        );
        setDistanceKm(String(displayDist));
      } else {
        setDistanceKm('');
      }
    },
    [unitPrefs.weightUnit, unitPrefs.distanceUnit]
  );

  const refreshPresets = useCallback(
    async (targetCategory: ExerciseCategory, autofillFirst = false) => {
      try {
        await syncExercisePresets(userId);
        const list = await getCategoryPresets(userId, targetCategory);
        setPresets(list);
        if (autofillFirst && list[0]) {
          applyPresetToForm(list[0]);
        }
        return list;
      } catch {
        return [];
      }
    },
    [userId, applyPresetToForm]
  );

  useEffect(() => {
    if (!isOpen) return;
    void refreshPresets(category, true);
  }, [isOpen, category, refreshPresets]);

  if (!isOpen && !outcome) return null;

  const isOutcomeView = Boolean(outcome);
  const activeCategory = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0];
  const isCardio = category === 'cardio';
  const topFivePresets = presets.slice(0, 5);
  const recordsBroken = Array.isArray(outcome?.recordsBroken)
    ? outcome.recordsBroken
    : [];

  const handleCategoryChange = (next: ExerciseCategory) => {
    setCategory(next);
    setIsNewMode(false);
    const found = CATEGORIES.find((c) => c.id === next);
    if (found?.presets[0]) setExerciseName(found.presets[0]);
  };

  const handleSelectNew = () => {
    setIsNewMode(true);
    setExerciseName('');
    if (isCardio) {
      setWeightOrIntensity('6');
    } else {
      const defaultLbs = 95;
      setWeightOrIntensity(
        String(Number(lbsToDisplay(defaultLbs, unitPrefs.weightUnit).toFixed(1)))
      );
    }
    setRepsOrMinutes(isCardio ? '20' : '10');
    setDistanceKm('');
  };

  const handleRequestDeletePreset = (
    e: React.MouseEvent,
    preset: LocalExercisePreset
  ) => {
    e.stopPropagation();
    if (!preset.is_custom) return;
    setPresetPendingDelete(preset);
  };

  const handleConfirmDeletePreset = async () => {
    if (!presetPendingDelete || !presetPendingDelete.is_custom) return;
    setDeletingPreset(true);
    try {
      await deleteExercisePreset(presetPendingDelete);
      await refreshPresets(category, false);
      setPresetPendingDelete(null);
    } finally {
      setDeletingPreset(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const a = Math.max(1, Number(weightOrIntensity) || 1);
    const b = Math.max(1, Number(repsOrMinutes) || 1);
    const dist = Math.max(0, Number(distanceKm) || 0);
    const finalName =
      exerciseName.trim() || presets[0]?.exercise_name || activeCategory.presets[0];

    const canonicalWeightOrIntensity = isCardio
      ? a
      : Number(displayToLbs(a, unitPrefs.weightUnit).toFixed(2));
    const canonicalDistanceKm = Number(
      displayToKm(dist, unitPrefs.distanceUnit).toFixed(3)
    );
    const effortScore = canonicalWeightOrIntensity * b;

    try {
      await upsertExercisePreset({
        userId,
        category,
        exerciseName: finalName,
        weightOrIntensity: canonicalWeightOrIntensity,
        repsOrMinutes: b,
        distanceKm: canonicalDistanceKm,
        isCustom: isNewMode ? true : undefined,
      });
      setIsNewMode(false);
      await refreshPresets(category, false);
    } catch {
      // Do not block workout logging if preset persistence fails
    }

    await onSubmit({
      exerciseName: finalName,
      category,
      volumeOrDuration: effortScore,
      distanceKm: canonicalDistanceKm,
      weight: isCardio ? null : canonicalWeightOrIntensity,
      reps: b,
    });
  };

  const handleClose = () => {
    setPresetPendingDelete(null);
    setMoreOpen(false);
    setIsNewMode(false);
    onClearOutcome();
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-40 flex items-end justify-center transition-colors duration-200 ${
        isOutcomeView
          ? 'pointer-events-none bg-slate-950/20'
          : 'bg-slate-950/85'
      }`}
    >
      <div
        className={`rpg-window w-full max-w-md border-b-0 text-slate-100 transition-all duration-200 ${
          isOutcomeView
            ? 'pointer-events-auto mx-3 mb-2 max-h-[38vh] overflow-y-auto px-4 pt-3 pb-3'
            : 'max-h-[88vh] overflow-y-auto px-5 pt-5'
        }`}
        style={{
          paddingBottom: isOutcomeView
            ? 'calc(0.75rem + env(safe-area-inset-bottom))'
            : 'calc(5.5rem + env(safe-area-inset-bottom))',
        }}
      >
        <div
          className={
            isOutcomeView
              ? 'mb-2 flex items-center justify-between'
              : 'mb-4 flex items-center justify-between'
          }
        >
          <h2 className="font-pixel-title text-xs text-amber-300">
            {outcome ? 'COMBAT SCROLL' : 'LOG EXERCISE'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="rpg-window-steel p-1.5 text-slate-300 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Compact Combat Outcome Parchment Scroll */}
        {outcome ? (
          <div className="space-y-2.5">
            <div className="rpg-parchment space-y-2 p-3">
              {outcome.isPersonalBest && (
                <div className="border-2 border-emerald-800 bg-emerald-300/60 px-2 py-1 text-center text-emerald-950">
                  <div className="flex items-center justify-center gap-1 font-pixel-title text-[8px]">
                    <Trophy className="h-3.5 w-3.5 shrink-0" />
                    <span>NEW PERSONAL BEST! (+35% DMG &amp; XP)</span>
                  </div>
                  {recordsBroken.length > 0 && (
                    <div className="mt-0.5 font-pixel-title text-[7px] text-emerald-900">
                      {recordsBroken.join(' • ')}
                    </div>
                  )}
                </div>
              )}

              {outcome.isCritical && (
                <div className="flex items-center justify-center gap-1.5 border-2 border-amber-700 bg-amber-300/60 px-2 py-1 font-pixel-title text-[8px] text-amber-950">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>CRITICAL HIT! PR EFFORT (1.5X)</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="border-2 border-[#7c4d1e] bg-[#ead3a3] px-2.5 py-1.5">
                  <div className="font-pixel-title text-[7px] text-[#5c3612]">DAMAGE</div>
                  <div className="mt-0.5 font-pixel-title text-xs text-red-800">
                    {outcome.damageDealt > 0 ? `-${outcome.damageDealt}` : 'DOJO'}
                  </div>
                </div>
                <div className="border-2 border-[#7c4d1e] bg-[#ead3a3] px-2.5 py-1.5">
                  <div className="font-pixel-title text-[7px] text-[#5c3612]">EXP GAINED</div>
                  <div className="mt-0.5 font-pixel-title text-xs text-emerald-900">
                    +{outcome.xpEarned}
                  </div>
                </div>
              </div>

              {outcome.biomeUnlocked && (
                <div className="flex items-center gap-2 border-2 border-emerald-800 bg-emerald-900/15 px-2.5 py-1.5">
                  <Compass className="h-4 w-4 shrink-0 text-emerald-900" />
                  <div className="min-w-0">
                    <div className="font-pixel-title text-[7px] text-emerald-900">
                      NEW REALM DISCOVERED
                    </div>
                    <div className="truncate text-sm font-bold text-[#2a1a0e]">
                      {outcome.biomeUnlocked}
                    </div>
                  </div>
                </div>
              )}

              {outcome.enemyDefeated && (
                <div className="border-2 border-amber-800 bg-amber-900/15 px-2.5 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5 font-pixel-title text-[8px] text-amber-950">
                      <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-800" />
                      <span className="truncate">{outcome.defeatedEnemyName} VANQUISHED!</span>
                    </div>
                    {outcome.goldEarned > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1 border border-amber-800 bg-[#2a1a0e] px-2 py-0.5 font-pixel-title text-[8px] text-amber-300">
                        <Coins className="h-3 w-3 shrink-0" />
                        <span>+{outcome.goldEarned}G</span>
                      </span>
                    )}
                  </div>
                  {outcome.lootDropped && (
                    <div className="mt-1.5 border-2 border-[#7c4d1e] bg-[#2a1a0e] px-2 py-1 text-xs text-amber-100">
                      <span className="font-pixel-title text-[8px] text-amber-300">
                        [{outcome.lootDropped.rarity}]
                      </span>{' '}
                      <span className="font-bold text-white">
                        {outcome.lootDropped.item_name}
                      </span>{' '}
                      <span className="text-emerald-300">
                        (+{outcome.lootDropped.bonus_value}{' '}
                        {outcome.lootDropped.bonus_stat.toUpperCase()})
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="rpg-btn-gold w-full py-2.5 text-[9px]"
            >
              CONTINUE QUEST
            </button>
          </div>
        ) : (
          /* Exercise Input Form */
          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div data-tutorial="logger-category" className="space-y-3">
              {/* Category Selector Tabs */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`shrink-0 border-2 px-3 py-2 text-left transition ${
                      category === cat.id
                        ? 'border-amber-200 bg-amber-500 text-slate-950'
                        : 'border-slate-600 bg-slate-950 text-slate-300'
                    }`}
                  >
                    <div className="text-base font-bold leading-none">{cat.label}</div>
                    <div
                      className={`mt-1 font-pixel-title text-[8px] ${
                        category === cat.id ? 'text-slate-950' : 'text-amber-300'
                      }`}
                    >
                      {cat.statTag}
                    </div>
                  </button>
                ))}
              </div>

              {/* Quick Selector: "New" + Most Recent 5 + "More" */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-pixel-title text-[8px] text-amber-200">
                    QUICK PRESETS (RECENT 5)
                  </span>
                  {isNewMode && (
                    <span className="font-pixel-title text-[7px] text-emerald-300">
                      CREATING NEW PRESET
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectNew}
                    className={`inline-flex shrink-0 items-center gap-1 border px-2.5 py-0.5 text-base font-bold transition ${
                      isNewMode
                        ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                        : 'border-emerald-400/70 bg-emerald-950/70 text-emerald-200 hover:border-emerald-300'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New</span>
                  </button>

                  {topFivePresets.map((preset) => {
                    const isSelected =
                      !isNewMode &&
                      exerciseName.trim().toLowerCase() ===
                        preset.exercise_name.trim().toLowerCase();

                    return (
                      <button
                        key={preset.local_id ?? preset.exercise_name}
                        type="button"
                        onClick={() => applyPresetToForm(preset)}
                        className={`shrink-0 border px-2.5 py-0.5 text-base font-bold transition ${
                          isSelected
                            ? 'border-sky-300 bg-sky-900/70 text-sky-200'
                            : 'border-slate-700 bg-slate-950 text-slate-400 hover:border-slate-500'
                        }`}
                      >
                        {preset.exercise_name}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setMoreOpen(true)}
                    className="inline-flex shrink-0 items-center gap-1 border border-amber-300/60 bg-slate-900 px-2.5 py-0.5 text-base font-bold text-amber-200 hover:border-amber-200"
                  >
                    <ListFilter className="h-3.5 w-3.5" />
                    <span>More ({presets.length})</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-pixel-title text-[9px] text-amber-200">
                  TECHNIQUE / EXERCISE
                </label>
                <input
                  type="text"
                  required
                  value={exerciseName}
                  onChange={(e) => setExerciseName(e.target.value)}
                  placeholder={activeCategory.placeholder}
                  className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div data-tutorial="logger-metrics" className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-pixel-title text-[9px] text-amber-200">
                    {isCardio
                      ? 'INTENSITY (1-10)'
                      : `WEIGHT (${unitPrefs.weightUnit.toUpperCase()})`}
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    required
                    value={weightOrIntensity}
                    onChange={(e) => setWeightOrIntensity(e.target.value)}
                    className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-pixel-title text-[9px] text-amber-200">
                    {isCardio ? 'MINUTES' : 'TOTAL REPS'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={repsOrMinutes}
                    onChange={(e) => setRepsOrMinutes(e.target.value)}
                    className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-pixel-title text-[9px] text-amber-200">
                  DISTANCE ({unitPrefs.distanceUnit.toUpperCase()} - OPTIONAL)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  placeholder="0.00"
                  className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="rpg-btn-gold flex w-full items-center justify-center gap-2 py-3.5 disabled:opacity-50"
              >
                <PixelSwordIcon className="h-4 w-4" />
                <span>{loading ? 'STRIKING...' : 'EXECUTE STRIKE'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Full Preset List ("More") Modal */}
        {moreOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/90 sm:items-center">
            <div
              className="rpg-window flex max-h-[75vh] w-full max-w-md flex-col p-4 text-slate-100"
              style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
            >
              <div className="mb-3 flex shrink-0 items-center justify-between border-b-2 border-slate-700 pb-2.5">
                <h3 className="font-pixel-title text-[10px] text-amber-300">
                  {activeCategory.label.toUpperCase()} PRESETS ({presets.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="border border-slate-500 bg-slate-900 px-2 py-1 font-pixel-title text-[8px] text-slate-200 hover:text-white"
                >
                  CLOSE <X className="inline h-3 w-3" />
                </button>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
                {presets.map((preset, idx) => {
                  const displayWeight = Number(
                    lbsToDisplay(preset.weight_or_intensity, unitPrefs.weightUnit).toFixed(1)
                  );
                  const displayDist = Number(
                    kmToDisplay(preset.distance_km, unitPrefs.distanceUnit).toFixed(2)
                  );

                  return (
                    <div
                      key={preset.local_id ?? `${preset.exercise_name}-${idx}`}
                      onClick={() => {
                        applyPresetToForm(preset);
                        setMoreOpen(false);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          applyPresetToForm(preset);
                          setMoreOpen(false);
                        }
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 border-2 border-slate-700 bg-slate-950 px-3 py-2.5 text-left hover:border-amber-300"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-base font-bold text-white">
                            {preset.exercise_name}
                          </span>
                          {preset.is_custom && (
                            <span className="shrink-0 border border-emerald-400/60 bg-emerald-950 px-1.5 py-0.5 font-pixel-title text-[7px] text-emerald-300">
                              CUSTOM
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-sm text-slate-300">
                          {isCardio
                            ? `INT ${preset.weight_or_intensity}/10 • ${preset.reps_or_minutes} MIN`
                            : `${displayWeight} ${unitPrefs.weightUnit.toUpperCase()} • ${preset.reps_or_minutes} REPS`}
                          {preset.distance_km > 0
                            ? ` • ${displayDist} ${unitPrefs.distanceUnit.toUpperCase()}`
                            : ''}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-pixel-title text-[8px] text-amber-300">
                          SELECT
                        </span>
                        {preset.is_custom && (
                          <button
                            type="button"
                            onClick={(e) => handleRequestDeletePreset(e, preset)}
                            aria-label={`Delete custom preset ${preset.exercise_name}`}
                            className="border border-rose-500/70 bg-rose-950/70 p-1.5 text-rose-200 hover:border-rose-400 hover:bg-rose-900/80"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Delete Preset Confirmation Modal */}
        {presetPendingDelete && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/90 px-4">
            <div className="rpg-window w-full max-w-sm space-y-4 p-4 text-slate-100">
              <div className="flex items-center justify-between border-b-2 border-slate-700 pb-2">
                <h3 className="font-pixel-title text-[10px] text-rose-300">
                  DELETE PRESET?
                </h3>
                <button
                  type="button"
                  disabled={deletingPreset}
                  onClick={() => setPresetPendingDelete(null)}
                  className="border border-slate-500 bg-slate-900 p-1 text-slate-300 hover:text-white disabled:opacity-50"
                  aria-label="Cancel delete"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="text-base text-slate-200">
                  Remove custom preset{' '}
                  <span className="font-bold text-white">
                    {presetPendingDelete.exercise_name}
                  </span>
                  ?
                </p>
                <p className="text-sm text-slate-400">
                  {isCardio
                    ? `INT ${presetPendingDelete.weight_or_intensity}/10 • ${presetPendingDelete.reps_or_minutes} MIN`
                    : `${Number(
                        lbsToDisplay(
                          presetPendingDelete.weight_or_intensity,
                          unitPrefs.weightUnit
                        ).toFixed(1)
                      )} ${unitPrefs.weightUnit.toUpperCase()} • ${presetPendingDelete.reps_or_minutes} REPS`}
                  {presetPendingDelete.distance_km > 0
                    ? ` • ${Number(
                        kmToDisplay(
                          presetPendingDelete.distance_km,
                          unitPrefs.distanceUnit
                        ).toFixed(2)
                      )} ${unitPrefs.distanceUnit.toUpperCase()}`
                    : ''}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deletingPreset}
                  onClick={() => setPresetPendingDelete(null)}
                  className="border-2 border-slate-600 bg-slate-900 py-2.5 font-pixel-title text-[8px] text-slate-200 hover:border-slate-400 disabled:opacity-50"
                >
                  CANCEL
                </button>
                <button
                  type="button"
                  disabled={deletingPreset}
                  onClick={() => void handleConfirmDeletePreset()}
                  className="border-2 border-rose-400 bg-rose-700 py-2.5 font-pixel-title text-[8px] text-white hover:bg-rose-600 disabled:opacity-50"
                >
                  {deletingPreset ? 'DELETING...' : 'DELETE'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};