import React, { useCallback, useEffect, useState } from 'react';
import { Trophy, Users, PlusSquare, Flame } from 'lucide-react';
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
      setStatusMsg('No adventurer found with that username.');
      return;
    }

    if (rivalProfile.id === profile.id) {
      setStatusMsg('Choose a fellow adventurer rather than yourself.');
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
    setStatusMsg(`Quest race issued to ${rivalProfile.username}!`);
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
      <div className="rpg-window flex items-center justify-between p-4">
        <div>
          <h2 className="font-pixel-title text-xs text-amber-300">GUILD RIVALS</h2>
          <p className="mt-1 text-base text-slate-300">
            First to 100% of their weekly goal claims the chest
          </p>
        </div>
        <Users className="h-6 w-6 text-amber-300" />
      </div>

      {/* Create New Weekly Challenge */}
      <form data-tutorial="rivals-form" onSubmit={handleCreateChallenge} className="rpg-window-steel space-y-3 p-4">
        <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300">
          <PlusSquare className="h-4 w-4" />
          <span>ISSUE 1V1 WEEKLY DUEL</span>
        </div>

        <input
          type="text"
          required
          value={rivalUsername}
          onChange={(e) => setRivalUsername(e.target.value)}
          placeholder="Friend's exact username"
          className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white focus:border-amber-400 focus:outline-none"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block font-pixel-title text-[8px] text-slate-300">
              YOUR TARGET
            </label>
            <input
              type="number"
              min="1"
              step="any"
              value={myTarget}
              onChange={(e) => setMyTarget(e.target.value)}
              className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white"
            />
          </div>
          <div>
            <label className="mb-1 block font-pixel-title text-[8px] text-slate-300">
              RIVAL TARGET
            </label>
            <input
              type="number"
              min="1"
              step="any"
              value={rivalTarget}
              onChange={(e) => setRivalTarget(e.target.value)}
              className="w-full border-2 border-slate-500 bg-slate-950 px-3 py-2 text-lg text-white"
            />
          </div>
        </div>

        {statusMsg && <p className="text-base font-bold text-sky-300">{statusMsg}</p>}

        <button type="submit" className="rpg-btn-gold w-full py-3">
          START WEEKLY RACE
        </button>
      </form>

      {/* Active & Recent Challenges */}
      {loading ? (
        <p className="text-center font-pixel-title text-[10px] text-slate-400">
          CONSULTING SCROLLS...
        </p>
      ) : challenges.length === 0 ? (
        <div className="rpg-window-steel p-6 text-center text-lg text-slate-300">
          No active duels. Challenge a friend above to begin a weekly race.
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
              <div key={c.id} className="rpg-window-steel space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-pixel-title text-[8px] text-slate-400">
                    WEEK OF {c.week_start}
                  </span>
                  <span
                    className={`flex items-center gap-1 border px-2 py-0.5 font-pixel-title text-[8px] ${
                      c.status === 'completed'
                        ? 'border-emerald-400 bg-emerald-950 text-emerald-300'
                        : 'border-amber-400 bg-amber-950 text-amber-300'
                    }`}
                  >
                    <Trophy className="h-3 w-3" />
                    <span>{c.status === 'completed' ? 'VICTORY' : 'ACTIVE'}</span>
                  </span>
                </div>

                {/* Player 1 Segmented Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-lg font-bold text-white">{c.p1_name}</span>
                    <span className="font-pixel-title text-[9px] text-emerald-300">
                      {c.p1_current_progress}/{c.p1_goal_target} ({p1Pct}%)
                    </span>
                  </div>
                  <div className="rpg-bar-track">
                    <div
                      className="rpg-bar-fill-hp"
                      style={{ width: `${p1Pct}%` }}
                    />
                  </div>
                </div>

                {/* Player 2 Segmented Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-lg font-bold text-white">{c.p2_name}</span>
                    <span className="font-pixel-title text-[9px] text-sky-300">
                      {c.p2_current_progress}/{c.p2_goal_target} ({p2Pct}%)
                    </span>
                  </div>
                  <div className="rpg-bar-track">
                    <div
                      className="rpg-bar-fill-xp"
                      style={{ width: `${p2Pct}%` }}
                    />
                  </div>
                </div>

                {c.status === 'active' && myPct < 100 && (
                  <button
                    type="button"
                    onClick={() => void handleAdvanceProgress(c)}
                    className="rpg-btn-gold flex w-full items-center justify-center gap-1.5 py-2.5 text-[10px]"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    <span>+1 GOAL PROGRESS</span>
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