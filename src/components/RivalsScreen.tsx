import React, { useCallback, useEffect, useState } from 'react';
import { Trophy, Users, PlusCircle, Flame } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { PlayerProfile } from '../db/fitquestDb';

interface ChallengeRow {
  id: string;
  week_start: string;
  player_1_id: string;
  player_2_id: string;
  p1_goal_target: number;
  p1_current_progress: number;
  p2_goal_target: number;
  p2_current_progress: number;
  status: 'active' | 'completed';
  p1_name?: string;
  p2_name?: string;
}

interface RivalsScreenProps {
  profile: PlayerProfile;
}

export const RivalsScreen: React.FC<RivalsScreenProps> = ({ profile }) => {
  const [challenges, setChallenges] = useState<ChallengeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [rivalUsername, setRivalUsername] = useState('');
  const [myTarget, setMyTarget] = useState('5');
  const [rivalTarget, setRivalTarget] = useState('5');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadChallenges = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('weekly_challenges')
        .select('*')
        .or(`player_1_id.eq.${profile.id},player_2_id.eq.${profile.id}`)
        .order('created_at', { ascending: false });

      if (error || !data) {
        setChallenges([]);
        return;
      }

      const playerIds = Array.from(
        new Set(data.flatMap((row) => [row.player_1_id as string, row.player_2_id as string]))
      );

      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, username')
        .in('id', playerIds);

      const nameMap = new Map<string, string>(
        (profilesData ?? []).map((p) => [p.id as string, p.username as string])
      );

      setChallenges(
        data.map((row) => ({
          id: row.id as string,
          week_start: row.week_start as string,
          player_1_id: row.player_1_id as string,
          player_2_id: row.player_2_id as string,
          p1_goal_target: Number(row.p1_goal_target),
          p1_current_progress: Number(row.p1_current_progress),
          p2_goal_target: Number(row.p2_goal_target),
          p2_current_progress: Number(row.p2_current_progress),
          status: (row.status as 'active' | 'completed') ?? 'active',
          p1_name: nameMap.get(row.player_1_id as string) ?? 'Player 1',
          p2_name: nameMap.get(row.player_2_id as string) ?? 'Player 2',
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [profile.id]);

  useEffect(() => {
    void loadChallenges();
  }, [loadChallenges]);

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    const cleanName = rivalUsername.trim().toLowerCase();
    if (!cleanName) return;

    const { data: rivalProfile, error: lookupError } = await supabase
      .from('profiles')
      .select('id, username')
      .ilike('username', cleanName)
      .single();

    if (lookupError || !rivalProfile) {
      setStatusMsg('Could not find a player with that username.');
      return;
    }

    if (rivalProfile.id === profile.id) {
      setStatusMsg('Pick a friend username rather than your own.');
      return;
    }

    const mondayIso = new Date().toISOString().slice(0, 10);
    const { error: insertError } = await supabase.from('weekly_challenges').insert({
      week_start: mondayIso,
      player_1_id: profile.id,
      player_2_id: rivalProfile.id,
      p1_goal_target: Math.max(1, Number(myTarget) || 5),
      p1_current_progress: 0,
      p2_goal_target: Math.max(1, Number(rivalTarget) || 5),
      p2_current_progress: 0,
      status: 'active',
    });

    if (insertError) {
      setStatusMsg(insertError.message);
      return;
    }

    setRivalUsername('');
    setStatusMsg(`Challenge started against ${rivalProfile.username}!`);
    await loadChallenges();
  };

  const handleAdvanceProgress = async (challenge: ChallengeRow) => {
    const isP1 = challenge.player_1_id === profile.id;
    const currentVal = isP1
      ? challenge.p1_current_progress
      : challenge.p2_current_progress;
    const targetVal = isP1 ? challenge.p1_goal_target : challenge.p2_goal_target;
    const nextVal = Number((currentVal + 1).toFixed(2));
    const reachedGoal = nextVal >= targetVal;

    const patch = isP1
      ? {
          p1_current_progress: nextVal,
          status: reachedGoal ? 'completed' : challenge.status,
        }
      : {
          p2_current_progress: nextVal,
          status: reachedGoal ? 'completed' : challenge.status,
        };

    const { error } = await supabase
      .from('weekly_challenges')
      .update(patch)
      .eq('id', challenge.id);

    if (!error) {
      await loadChallenges();
    }
  };

  return (
    <div className="min-h-full space-y-5 px-4 pb-28 pt-4 text-slate-100">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight">Weekly Friend Races</h2>
          <p className="text-xs text-slate-400">
            First to 100% of their personal goal wins extra rewards
          </p>
        </div>
        <Users className="h-5 w-5 text-amber-400" />
      </div>

      {/* Create New Weekly Challenge */}
      <form
        onSubmit={handleCreateChallenge}
        className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/80 p-4"
      >
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
          <PlusCircle className="h-4 w-4" />
          Start 1v1 Goal Race
        </div>

        <input
          type="text"
          required
          value={rivalUsername}
          onChange={(e) => setRivalUsername(e.target.value)}
          placeholder="Friend's exact username"
          className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400">
              Your Goal Target
            </label>
            <input
              type="number"
              min="1"
              step="any"
              value={myTarget}
              onChange={(e) => setMyTarget(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400">
              Friend&apos;s Goal Target
            </label>
            <input
              type="number"
              min="1"
              step="any"
              value={rivalTarget}
              onChange={(e) => setRivalTarget(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        {statusMsg && <p className="text-xs font-semibold text-sky-300">{statusMsg}</p>}

        <button
          type="submit"
          className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950"
        >
          Launch Weekly Race
        </button>
      </form>

      {/* Active & Recent Challenges */}
      {loading ? (
        <p className="text-center text-xs text-slate-400">Loading challenges...</p>
      ) : challenges.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
          No weekly challenges yet. Challenge a friend above to start a race.
        </div>
      ) : (
        <div className="space-y-3">
          {challenges.map((c) => {
            const p1Pct = Math.min(
              100,
              Math.round((c.p1_current_progress / Math.max(1, c.p1_goal_target)) * 100)
            );
            const p2Pct = Math.min(
              100,
              Math.round((c.p2_current_progress / Math.max(1, c.p2_goal_target)) * 100)
            );
            const isP1 = c.player_1_id === profile.id;
            const myPct = isP1 ? p1Pct : p2Pct;

            return (
              <div
                key={c.id}
                className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/80 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400">
                    Week of {c.week_start}
                  </span>
                  <span
                    className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      c.status === 'completed'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    <Trophy className="h-3 w-3" />
                    {c.status === 'completed' ? 'Completed' : 'In Progress'}
                  </span>
                </div>

                {/* Player 1 Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-white">{c.p1_name}</span>
                    <span className="text-emerald-400">
                      {c.p1_current_progress}/{c.p1_goal_target} ({p1Pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-950">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${p1Pct}%` }}
                    />
                  </div>
                </div>

                {/* Player 2 Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-white">{c.p2_name}</span>
                    <span className="text-sky-400">
                      {c.p2_current_progress}/{c.p2_goal_target} ({p2Pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-950">
                    <div
                      className="h-full rounded-full bg-sky-500 transition-all duration-300"
                      style={{ width: `${p2Pct}%` }}
                    />
                  </div>
                </div>

                {c.status === 'active' && myPct < 100 && (
                  <button
                    type="button"
                    onClick={() => void handleAdvanceProgress(c)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2 text-xs font-extrabold text-amber-300 hover:bg-slate-700"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    +1 Goal Progress
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};