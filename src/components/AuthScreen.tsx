import React, { useState } from 'react';
import { Swords, Mail, Lock, User, Target } from 'lucide-react';
import type { FitnessGoal } from '../db/fitquestDb';

interface AuthScreenProps {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (params: {
    email: string;
    password: string;
    username?: string;
    fitnessGoal?: FitnessGoal;
  }) => Promise<void>;
  loading: boolean;
  error: string | null;
}

const GOAL_OPTIONS: { value: FitnessGoal; label: string; desc: string }[] = [
  { value: 'strength', label: 'Strength & Lifts', desc: 'Bonus XP on compound & upper/lower lifts' },
  { value: 'weight_loss', label: 'Lose Weight', desc: 'Bonus XP on cardio & full-body sessions' },
  { value: 'endurance', label: 'Endurance & Distance', desc: 'Bonus XP on cardio & lower-body volume' },
  { value: 'wellness', label: 'General Wellness', desc: 'Balanced bonus across all movement types' },
];

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onSignIn,
  onSignUp,
  loading,
  error,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>('wellness');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfoMessage(null);

    try {
      if (mode === 'signin') {
        await onSignIn(email.trim(), password);
      } else {
        await onSignUp({
          email: email.trim(),
          password,
          username: username.trim() || undefined,
          fitnessGoal,
        });
        setInfoMessage(
          'Account created! If email confirmation is enabled in Supabase, check your inbox to sign in.'
        );
      }
    } catch {
      // Error state is surfaced via the error prop
    }
  };

  return (
    <div
      className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-slate-950 px-5 text-slate-100"
      style={{
        paddingTop: 'calc(1.5rem + env(safe-area-inset-top))',
        paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
      }}
    >
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 ring-1 ring-amber-400/40">
          <Swords className="h-7 w-7 text-amber-400" />
        </div>
        <h1 className="text-2xl font-black tracking-tight text-white">FitQuest</h1>
        <p className="mt-1 text-xs text-slate-400">
          Turn every workout into XP, boss damage, and loot
        </p>
      </div>

      {/* Sign In / Sign Up Switch */}
      <div className="mb-5 grid grid-cols-2 rounded-2xl bg-slate-900 p-1 ring-1 ring-white/10">
        <button
          type="button"
          onClick={() => {
            setMode('signin');
            setInfoMessage(null);
          }}
          className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
            mode === 'signin'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setInfoMessage(null);
          }}
          className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
            mode === 'signup'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Create Account
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/80 p-5 shadow-xl"
      >
        {mode === 'signup' && (
          <>
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <User className="h-3.5 w-3.5 text-amber-400" />
                Adventurer Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., iron_runner"
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <Target className="h-3.5 w-3.5 text-amber-400" />
                Primary Fitness Goal
              </label>
              <div className="grid grid-cols-1 gap-2">
                {GOAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFitnessGoal(opt.value)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      fitnessGoal === opt.value
                        ? 'border-amber-400 bg-amber-500/15 text-white'
                        : 'border-white/10 bg-slate-950/70 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <Mail className="h-3.5 w-3.5 text-amber-400" />
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <Lock className="h-3.5 w-3.5 text-amber-400" />
            Password
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs font-semibold text-rose-300">
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-300">
            {infoMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-amber-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 disabled:opacity-50"
        >
          {loading
            ? 'Please wait...'
            : mode === 'signin'
              ? 'Enter FitQuest'
              : 'Create Adventurer'}
        </button>
      </form>
    </div>
  );
};