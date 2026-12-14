import React, { useState } from 'react';
import { Mail, Lock, User, Target } from 'lucide-react';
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

  const logoSrc = `${import.meta.env.BASE_URL}logo.png`;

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
          'Hero registered! If email confirmation is active in Supabase, check your inbox to enter the realm.'
        );
      }
    } catch {
      // Surfaced via error prop
    }
  };

  return (
    <div
      className="biome-citadel crt-scanlines mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 text-slate-100"
      style={{
        paddingTop: 'calc(1.5rem + env(safe-area-inset-top))',
        paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
      }}
    >
      <div className="mb-6 text-center">
        <img
          src={logoSrc}
          alt="FitQuest — Fitness RPG"
          draggable={false}
          className="mx-auto h-auto w-56 select-none drop-shadow-[0_6px_14px_rgba(254,181,1,0.22)] sm:w-64"
          style={{ imageRendering: 'pixelated' }}
        />
        <p className="mt-2 text-lg text-slate-200">
          Turn every workout into XP, boss damage, and loot
        </p>
      </div>

      {/* Sign In / Sign Up Switch */}
      <div className="rpg-window-steel mb-5 grid grid-cols-2 gap-1 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('signin');
            setInfoMessage(null);
          }}
          className={`py-2.5 font-pixel-title text-[10px] transition ${
            mode === 'signin'
              ? 'border-2 border-amber-200 bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          CONTINUE
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setInfoMessage(null);
          }}
          className={`py-2.5 font-pixel-title text-[10px] transition ${
            mode === 'signup'
              ? 'border-2 border-amber-200 bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          NEW HERO
        </button>
      </div>

      <form onSubmit={handleSubmit} className="rpg-window space-y-4 p-5">
        {mode === 'signup' && (
          <>
            <div>
              <label className="mb-1 flex items-center gap-1.5 font-pixel-title text-[9px] text-amber-200">
                <User className="h-3.5 w-3.5 text-amber-300" />
                <span>HERO NAME</span>
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., iron_runner"
                className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 font-pixel-title text-[9px] text-amber-200">
                <Target className="h-3.5 w-3.5 text-amber-300" />
                <span>CHOOSE YOUR CLASS GOAL</span>
              </label>
              <div className="grid grid-cols-1 gap-2">
                {GOAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFitnessGoal(opt.value)}
                    className={`border-2 px-3 py-2 text-left transition ${
                      fitnessGoal === opt.value
                        ? 'border-amber-300 bg-amber-500/20 text-white'
                        : 'border-slate-600 bg-slate-950/90 text-slate-400'
                    }`}
                  >
                    <div className="font-pixel-title text-[9px] text-amber-200">
                      {opt.label}
                    </div>
                    <div className="mt-0.5 text-base text-slate-300">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <div>
          <label className="mb-1 flex items-center gap-1.5 font-pixel-title text-[9px] text-amber-200">
            <Mail className="h-3.5 w-3.5 text-amber-300" />
            <span>GUILD EMAIL</span>
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1.5 font-pixel-title text-[9px] text-amber-200">
            <Lock className="h-3.5 w-3.5 text-amber-300" />
            <span>SECRET PASSCODE</span>
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white focus:border-amber-400 focus:outline-none"
          />
        </div>

        {error && (
          <div className="border-2 border-rose-500 bg-rose-950 px-3 py-2 text-base font-bold text-rose-200">
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="border-2 border-emerald-500 bg-emerald-950 px-3 py-2 text-base font-bold text-emerald-200">
            {infoMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="rpg-btn-gold w-full py-3.5 disabled:opacity-50"
        >
          {loading
            ? 'LOADING...'
            : mode === 'signin'
              ? 'ENTER REALM'
              : 'CREATE HERO'}
        </button>
      </form>
    </div>
  );
};