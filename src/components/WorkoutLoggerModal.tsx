import React, { useState } from 'react';
import { X, Trophy, Sparkles, Compass } from 'lucide-react';
import type { ExerciseCategory } from '../db/fitquestDb';
import type { CombatOutcome, LogWorkoutParams } from '../hooks/useWorkoutLogger';
import { PixelSwordIcon } from './PixelArt';

interface WorkoutLoggerModalProps {
  isOpen: boolean;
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
  onClose,
  onSubmit,
  loading,
  outcome,
  onClearOutcome,
}) => {
  const [category, setCategory] = useState<ExerciseCategory>('upper');
  const [exerciseName, setExerciseName] = useState('Bench Press');
  const [weightOrIntensity, setWeightOrIntensity] = useState('135');
  const [repsOrMinutes, setRepsOrMinutes] = useState('10');
  const [distanceKm, setDistanceKm] = useState('');

  if (!isOpen) return null;

  const activeCategory = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0];
  const isCardio = category === 'cardio';

  const handleCategoryChange = (next: ExerciseCategory) => {
    setCategory(next);
    const found = CATEGORIES.find((c) => c.id === next);
    if (found?.presets[0]) setExerciseName(found.presets[0]);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const a = Math.max(1, Number(weightOrIntensity) || 1);
    const b = Math.max(1, Number(repsOrMinutes) || 1);
    const effortScore = a * b;
    const dist = Math.max(0, Number(distanceKm) || 0);

    await onSubmit({
      exerciseName: exerciseName.trim() || activeCategory.presets[0],
      category,
      volumeOrDuration: effortScore,
      distanceKm: dist,
      weight: isCardio ? null : a,
      reps: isCardio ? null : b,
    });
  };

  const handleClose = () => {
    onClearOutcome();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/85">
      <div
        className="rpg-window max-h-[88vh] w-full max-w-md overflow-y-auto border-b-0 px-5 pt-5 text-slate-100"
        style={{ paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
      >
        <div className="mb-4 flex items-center justify-between">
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

        {/* Combat Outcome Parchment Scroll */}
        {outcome ? (
          <div className="space-y-4 py-1">
            <div className="rpg-parchment space-y-3 p-4">
              {outcome.isPersonalBest && (
                <div className="border-2 border-emerald-800 bg-emerald-300/60 px-2.5 py-2 text-center text-emerald-950">
                  <div className="flex items-center justify-center gap-1.5 font-pixel-title text-[9px]">
                    <Trophy className="h-4 w-4 shrink-0" />
                    <span>NEW PERSONAL BEST! (+35% DMG &amp; XP)</span>
                  </div>
                  {outcome.recordsBroken.length > 0 && (
                    <div className="mt-1 font-pixel-title text-[7px] text-emerald-900">
                      {outcome.recordsBroken.join(' • ')}
                    </div>
                  )}
                </div>
              )}

              {outcome.isCritical && (
                <div className="flex items-center justify-center gap-2 border-2 border-amber-700 bg-amber-300/60 px-2.5 py-1.5 font-pixel-title text-[9px] text-amber-950">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>CRITICAL HIT! PR EFFORT (1.5X)</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="border-2 border-[#7c4d1e] bg-[#ead3a3] p-3">
                  <div className="font-pixel-title text-[8px] text-[#5c3612]">DAMAGE</div>
                  <div className="mt-1.5 font-pixel-title text-sm text-red-800">
                    {outcome.damageDealt > 0 ? `-${outcome.damageDealt}` : 'DOJO'}
                  </div>
                </div>
                <div className="border-2 border-[#7c4d1e] bg-[#ead3a3] p-3">
                  <div className="font-pixel-title text-[8px] text-[#5c3612]">EXP GAINED</div>
                  <div className="mt-1.5 font-pixel-title text-sm text-emerald-900">
                    +{outcome.xpEarned}
                  </div>
                </div>
              </div>

              {outcome.biomeUnlocked && (
                <div className="flex items-center gap-3 border-2 border-emerald-800 bg-emerald-900/15 p-3">
                  <Compass className="h-6 w-6 shrink-0 text-emerald-900" />
                  <div>
                    <div className="font-pixel-title text-[8px] text-emerald-900">
                      NEW REALM DISCOVERED
                    </div>
                    <div className="mt-0.5 text-lg font-bold text-[#2a1a0e]">
                      {outcome.biomeUnlocked}
                    </div>
                  </div>
                </div>
              )}

              {outcome.enemyDefeated && (
                <div className="border-2 border-amber-800 bg-amber-900/15 p-3">
                  <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-950">
                    <Trophy className="h-4 w-4 shrink-0 text-amber-800" />
                    <span>{outcome.defeatedEnemyName} VANQUISHED!</span>
                  </div>
                  {outcome.lootDropped && (
                    <div className="mt-2 border-2 border-[#7c4d1e] bg-[#2a1a0e] p-2.5 text-base text-amber-100">
                      <span className="font-pixel-title text-[9px] text-amber-300">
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
              className="rpg-btn-gold w-full py-3.5"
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

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-1.5">
                {activeCategory.presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setExerciseName(preset)}
                    className={`border px-2.5 py-0.5 text-base font-bold ${
                      exerciseName === preset
                        ? 'border-sky-300 bg-sky-900/70 text-sky-200'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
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
                    {isCardio ? 'INTENSITY (1-10)' : 'WEIGHT (LBS/KG)'}
                  </label>
                  <input
                    type="number"
                    min="1"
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
                  DISTANCE (KM - OPTIONAL)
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
      </div>
    </div>
  );
};