import React, { useState } from 'react';
import { X, Swords, Trophy, Sparkles, Compass } from 'lucide-react';
import type { ExerciseCategory } from '../db/fitquestDb';
import type { CombatOutcome, LogWorkoutParams } from '../hooks/useWorkoutLogger';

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
    statTag: '+Attack',
    placeholder: 'e.g., Bench Press, Pull-Ups',
    presets: ['Bench Press', 'Overhead Press', 'Barbell Row', 'Push-Ups'],
  },
  {
    id: 'lower',
    label: 'Lower Body',
    statTag: '+Speed',
    placeholder: 'e.g., Back Squat, Lunges',
    presets: ['Back Squat', 'Romanian Deadlift', 'Walking Lunges', 'Box Jumps'],
  },
  {
    id: 'cardio',
    label: 'Cardio',
    statTag: '+Stamina',
    placeholder: 'e.g., Outdoor Run, Swim',
    presets: ['Outdoor Run', 'Cycling', 'Swimming', 'Rowing'],
  },
  {
    id: 'full_body',
    label: 'Full Body',
    statTag: '+Defense',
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
    });
  };

  const handleClose = () => {
    onClearOutcome();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 backdrop-blur-sm">
      <div
        className="w-full max-w-md rounded-t-3xl border-t border-white/15 bg-slate-900 px-5 pt-5 text-slate-100 shadow-2xl"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold tracking-tight">
            {outcome ? 'Combat Report' : 'Log Exercise'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full bg-slate-800 p-2 text-slate-400 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Combat Outcome Screen */}
        {outcome ? (
          <div className="space-y-4 py-2">
            {outcome.isCritical && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-amber-500/20 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/40">
                <Sparkles className="h-4 w-4" />
                Personal Effort PR! Critical Hit (1.5x)
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl bg-slate-950 p-4">
                <div className="text-xs text-slate-400">Damage Dealt</div>
                <div className="mt-1 text-2xl font-black text-rose-400">
                  {outcome.damageDealt > 0 ? `-${outcome.damageDealt} HP` : 'Training'}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-950 p-4">
                <div className="text-xs text-slate-400">Total XP Gained</div>
                <div className="mt-1 text-2xl font-black text-emerald-400">
                  +{outcome.xpEarned} XP
                </div>
              </div>
            </div>

            {outcome.biomeUnlocked && (
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <Compass className="h-6 w-6 shrink-0 text-emerald-400" />
                <div>
                  <div className="text-xs font-bold uppercase text-emerald-300">
                    New Region Reached!
                  </div>
                  <div className="text-sm font-extrabold text-white">
                    {outcome.biomeUnlocked}
                  </div>
                </div>
              </div>
            )}

            {outcome.enemyDefeated && (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
                  <Trophy className="h-5 w-5" />
                  Defeated {outcome.defeatedEnemyName}!
                </div>
                {outcome.lootDropped && (
                  <div className="mt-2 rounded-xl bg-slate-950/90 p-3 text-xs">
                    <span className="font-bold text-purple-400">
                      [{outcome.lootDropped.rarity}]
                    </span>{' '}
                    <span className="font-extrabold text-white">
                      {outcome.lootDropped.item_name}
                    </span>{' '}
                    <span className="text-emerald-400">
                      (+{outcome.lootDropped.bonus_value}{' '}
                      {outcome.lootDropped.bonus_stat.toUpperCase()})
                    </span>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-extrabold text-slate-950"
            >
              Continue Quest
            </button>
          </div>
        ) : (
          /* Exercise Input Form */
          <form onSubmit={handleFormSubmit} className="space-y-4">
            {/* Category Pills */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-left transition ${
                    category === cat.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{cat.label}</div>
                  <div
                    className={`text-[10px] font-bold ${
                      category === cat.id ? 'text-slate-900' : 'text-amber-400'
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
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    exerciseName === preset
                      ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400'
                      : 'bg-slate-800/80 text-slate-400'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-400">
                Exercise Name
              </label>
              <input
                type="text"
                required
                value={exerciseName}
                onChange={(e) => setExerciseName(e.target.value)}
                placeholder={activeCategory.placeholder}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-400">
                  {isCardio ? 'Intensity (1-10)' : 'Weight (lbs/kg)'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={weightOrIntensity}
                  onChange={(e) => setWeightOrIntensity(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-400">
                  {isCardio ? 'Duration (mins)' : 'Total Reps'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={repsOrMinutes}
                  onChange={(e) => setRepsOrMinutes(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-400">
                Distance Covered (km — optional, advances world map)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 disabled:opacity-50"
            >
              <Swords className="h-4 w-4" />
              {loading ? 'Calculating Strike...' : 'Complete Set & Deal Damage'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};