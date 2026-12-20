import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Trophy,
  Users,
  PlusSquare,
  Flame,
  Search,
  UserPlus,
  Check,
  X,
  Eye,
  Swords,
  Clock,
  Send,
  Crown,
  MapPin,
  Coins,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { LocalWorkoutLog, PlayerProfile } from '../db/fitquestDb';
import {
  loadFriendsSnapshot,
  removeFriendship,
  respondToFriendRequest,
  searchAdventurersByUsername,
  sendFriendRequest,
  type FriendDirectoryEntry,
  type FriendsSnapshot,
} from '../lib/friends';
import { formatDistance, getUnitPreferences, UNIT_PREFS_CHANGE_EVENT, type UnitPreferences } from '../lib/units';
import { PixelHeroAvatar } from './PixelArt';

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
  const [unitPrefs, setUnitPrefs] = useState<UnitPreferences>(() => getUnitPreferences());
  const [challenges, setChallenges] = useState<ChallengeRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Friends & Requests state
  const [friendsSnap, setFriendsSnap] = useState<FriendsSnapshot>({
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
  });
  const [friendsLoading, setFriendsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlayerProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [friendBanner, setFriendBanner] = useState<string | null>(null);
  const [busyFriendId, setBusyFriendId] = useState<string | null>(null);

  // Friend Profile Modal state
  const [inspectedFriend, setInspectedFriend] = useState<PlayerProfile | null>(null);
  const [friendRecentLogs, setFriendRecentLogs] = useState<LocalWorkoutLog[]>([]);
  const [loadingFriendLogs, setLoadingFriendLogs] = useState(false);

  // Challenge form state
  const challengeFormRef = useRef<HTMLFormElement | null>(null);
  const [rivalUsername, setRivalUsername] = useState('');
  const [myTarget, setMyTarget] = useState('5');
  const [rivalTarget, setRivalTarget] = useState('5');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<UnitPreferences>).detail;
      if (detail) setUnitPrefs(detail);
    };
    window.addEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
  }, []);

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

  const loadFriends = useCallback(async () => {
    setFriendsLoading(true);
    try {
      const snap = await loadFriendsSnapshot(profile.id);
      setFriendsSnap(snap);
    } finally {
      setFriendsLoading(false);
    }
  }, [profile.id]);

  useEffect(() => {
    void loadChallenges();
    void loadFriends();
  }, [loadChallenges, loadFriends]);

  const handleSearchUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    setFriendBanner(null);
    setSearching(true);
    try {
      const matches = await searchAdventurersByUsername(searchQuery, profile.id);
      setSearchResults(matches);
      if (matches.length === 0) {
        setFriendBanner('No adventurers matched that username.');
      }
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (target: PlayerProfile) => {
    setBusyFriendId(target.id);
    setFriendBanner(null);
    try {
      const res = await sendFriendRequest(profile.id, target.id);
      setFriendBanner(
        res.ok ? `Friend request sent to ${target.username}!` : res.error ?? 'Could not send request.'
      );
      if (res.ok) {
        await loadFriends();
      }
    } finally {
      setBusyFriendId(null);
    }
  };

  const handleRespondRequest = async (
    entry: FriendDirectoryEntry,
    decision: 'accepted' | 'declined'
  ) => {
    setBusyFriendId(entry.friendshipId);
    setFriendBanner(null);
    try {
      const res = await respondToFriendRequest(entry.friendshipId, decision);
      setFriendBanner(
        res.ok
          ? decision === 'accepted'
            ? `${entry.profile.username} joined your Friends List!`
            : `Declined request from ${entry.profile.username}.`
          : res.error ?? 'Unable to update request.'
      );
      if (res.ok) {
        await loadFriends();
      }
    } finally {
      setBusyFriendId(null);
    }
  };

  const handleCancelOrRemove = async (entry: FriendDirectoryEntry) => {
    setBusyFriendId(entry.friendshipId);
    setFriendBanner(null);
    try {
      const res = await removeFriendship(entry.friendshipId);
      setFriendBanner(
        res.ok
          ? entry.status === 'pending'
            ? `Canceled request to ${entry.profile.username}.`
            : `Removed ${entry.profile.username} from friends.`
          : res.error ?? 'Unable to update friendship.'
      );
      if (res.ok) {
        await loadFriends();
      }
    } finally {
      setBusyFriendId(null);
    }
  };

  const handleOpenFriendProfile = async (friendProfile: PlayerProfile) => {
    setInspectedFriend(friendProfile);
    setFriendRecentLogs([]);
    setLoadingFriendLogs(true);
    try {
      const { data } = await supabase
        .from('workout_logs')
        .select('*')
        .eq('user_id', friendProfile.id)
        .order('created_at', { ascending: false })
        .limit(5);

      setFriendRecentLogs((data as LocalWorkoutLog[] | null) ?? []);
    } finally {
      setLoadingFriendLogs(false);
    }
  };

  const handleChallengeFriend = (friendUsername: string) => {
    setRivalUsername(friendUsername);
    setStatusMsg(`Ready to issue weekly race to ${friendUsername}.`);
    challengeFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const getRelationForUser = (
    userId: string
  ): 'friend' | 'incoming' | 'outgoing' | 'none' => {
    if (friendsSnap.friends.some((f) => f.otherUserId === userId)) return 'friend';
    if (friendsSnap.incomingRequests.some((r) => r.otherUserId === userId)) return 'incoming';
    if (friendsSnap.outgoingRequests.some((r) => r.otherUserId === userId)) return 'outgoing';
    return 'none';
  };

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

  const totalPendingCount =
    friendsSnap.incomingRequests.length + friendsSnap.outgoingRequests.length;

  return (
    <div className="min-h-full space-y-5 px-4 pb-28 pt-4 text-slate-100">
      {/* Header */}
      <div className="rpg-window flex items-center justify-between p-4">
        <div>
          <h2 className="font-pixel-title text-xs text-amber-300">GUILD RIVALS</h2>
          <p className="mt-1 text-base text-slate-300">
            Track friends, inspect profiles, and race weekly goals
          </p>
        </div>
        <Users className="h-6 w-6 text-amber-300" />
      </div>

      {/* Friends Search & Directory */}
      <section className="rpg-window-steel space-y-4 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-pixel-title text-[9px] text-amber-300">
            <Users className="h-4 w-4" />
            <span>FRIENDS ({friendsSnap.friends.length})</span>
          </div>
          {totalPendingCount > 0 && (
            <span className="border border-sky-400/70 bg-sky-950 px-2 py-0.5 font-pixel-title text-[8px] text-sky-300">
              {totalPendingCount} PENDING
            </span>
          )}
        </div>

        {/* Search by Username */}
        <form onSubmit={handleSearchUsers} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search adventurer by username..."
              className="w-full border-2 border-slate-500 bg-slate-950 py-2 pl-9 pr-3 text-base text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rpg-btn-gold shrink-0 px-3.5 py-2 text-[9px] disabled:opacity-50"
          >
            {searching ? '...' : 'SEARCH'}
          </button>
        </form>

        {friendBanner && (
          <p className="text-sm font-bold text-sky-300">{friendBanner}</p>
        )}

        {/* Search Results */}
        {searchResults.length > 0 && (
          <div className="space-y-2 border-t border-slate-700 pt-3">
            <div className="font-pixel-title text-[8px] text-slate-400">
              SEARCH RESULTS
            </div>
            {searchResults.map((candidate) => {
              const rel = getRelationForUser(candidate.id);
              return (
                <div
                  key={candidate.id}
                  className="flex items-center justify-between gap-2 border-2 border-slate-700 bg-slate-950 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PixelHeroAvatar
                      avatarClass={candidate.avatar_class}
                      avatarColor={candidate.avatar_color}
                      bodyType={candidate.body_type}
                      skinTone={candidate.skin_tone}
                      hairStyle={candidate.hair_style}
                      className="h-10 w-10 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-base font-bold text-white">
                        {candidate.username}
                      </div>
                      <div className="font-pixel-title text-[7px] text-amber-300">
                        LV.{candidate.level} • {candidate.current_biome}
                      </div>
                    </div>
                  </div>

                  {rel === 'friend' ? (
                    <span className="border border-emerald-400/60 bg-emerald-950 px-2 py-1 font-pixel-title text-[7px] text-emerald-300">
                      FRIENDS
                    </span>
                  ) : rel === 'outgoing' ? (
                    <span className="border border-sky-400/60 bg-sky-950 px-2 py-1 font-pixel-title text-[7px] text-sky-300">
                      SENT
                    </span>
                  ) : rel === 'incoming' ? (
                    <span className="border border-amber-400/60 bg-amber-950 px-2 py-1 font-pixel-title text-[7px] text-amber-300">
                      REQUESTED
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busyFriendId === candidate.id}
                      onClick={() => void handleSendRequest(candidate)}
                      className="flex shrink-0 items-center gap-1 border-2 border-amber-300 bg-amber-500 px-2.5 py-1 font-pixel-title text-[8px] text-slate-950 disabled:opacity-50"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>ADD</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pending Requests (Received & Sent) */}
        {(friendsSnap.incomingRequests.length > 0 ||
          friendsSnap.outgoingRequests.length > 0) && (
          <div className="space-y-3 border-t border-slate-700 pt-3">
            {friendsSnap.incomingRequests.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-pixel-title text-[8px] text-amber-300">
                  <Clock className="h-3.5 w-3.5" />
                  <span>RECEIVED REQUESTS ({friendsSnap.incomingRequests.length})</span>
                </div>
                {friendsSnap.incomingRequests.map((req) => (
                  <div
                    key={req.friendshipId}
                    className="flex items-center justify-between gap-2 border-2 border-amber-400/50 bg-slate-950 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-base font-bold text-white">
                        {req.profile.username}
                      </div>
                      <div className="font-pixel-title text-[7px] text-slate-400">
                        LV.{req.profile.level} • {req.profile.current_biome}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        disabled={busyFriendId === req.friendshipId}
                        onClick={() => void handleRespondRequest(req, 'accepted')}
                        className="flex items-center gap-1 border border-emerald-400 bg-emerald-700 px-2 py-1 font-pixel-title text-[7px] text-white disabled:opacity-50"
                      >
                        <Check className="h-3 w-3" />
                        <span>ACCEPT</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyFriendId === req.friendshipId}
                        onClick={() => void handleRespondRequest(req, 'declined')}
                        className="flex items-center gap-1 border border-rose-500 bg-rose-950 px-2 py-1 font-pixel-title text-[7px] text-rose-200 disabled:opacity-50"
                      >
                        <X className="h-3 w-3" />
                        <span>DECLINE</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {friendsSnap.outgoingRequests.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-pixel-title text-[8px] text-sky-300">
                  <Send className="h-3.5 w-3.5" />
                  <span>SENT REQUESTS ({friendsSnap.outgoingRequests.length})</span>
                </div>
                {friendsSnap.outgoingRequests.map((req) => (
                  <div
                    key={req.friendshipId}
                    className="flex items-center justify-between gap-2 border-2 border-slate-700 bg-slate-950 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-base font-bold text-white">
                        {req.profile.username}
                      </div>
                      <div className="font-pixel-title text-[7px] text-sky-300">
                        PENDING APPROVAL
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyFriendId === req.friendshipId}
                      onClick={() => void handleCancelOrRemove(req)}
                      className="border border-slate-600 bg-slate-900 px-2.5 py-1 font-pixel-title text-[7px] text-slate-300 hover:border-rose-400 hover:text-rose-200 disabled:opacity-50"
                    >
                      CANCEL
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Existing Friends List */}
        <div className="space-y-2 border-t border-slate-700 pt-3">
          {friendsLoading ? (
            <p className="py-2 text-center font-pixel-title text-[9px] text-slate-400">
              LOADING FRIENDS...
            </p>
          ) : friendsSnap.friends.length === 0 ? (
            <p className="py-2 text-center text-base text-slate-400">
              Search by username above to add friends and compare weekly progress.
            </p>
          ) : (
            friendsSnap.friends.map((entry) => {
              const f = entry.profile;
              return (
                <div
                  key={entry.friendshipId}
                  className="space-y-2.5 border-2 border-slate-700 bg-slate-950 p-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-amber-300/70 bg-slate-900">
                        <PixelHeroAvatar
                          avatarClass={f.avatar_class}
                          avatarColor={f.avatar_color}
                          bodyType={f.body_type}
                          skinTone={f.skin_tone}
                          hairStyle={f.hair_style}
                          className="h-11 w-11"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-base font-bold text-white">
                            {f.username}
                          </span>
                          <span className="shrink-0 border border-amber-400/60 bg-amber-950 px-1.5 py-0.5 font-pixel-title text-[7px] text-amber-300">
                            LV.{f.level}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 font-pixel-title text-[7px] text-slate-300">
                          <span className="text-emerald-300">
                            {formatDistance(
                              Number(f.total_distance_km || 0),
                              unitPrefs.distanceUnit,
                              1
                            )}
                          </span>
                          <span>•</span>
                          <span className="truncate text-amber-200/80">
                            {f.current_biome}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleChallengeFriend(f.username)}
                      className="rpg-btn-gold flex min-w-0 items-center justify-center gap-1.5 overflow-hidden px-2.5 py-2 text-[7px] tracking-tight sm:gap-2 sm:px-3 sm:text-[8px] whitespace-nowrap leading-none"
                    >
                      <Swords className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                      <span className="truncate" style={{ fontSize: 'clamp(0.42rem, 1.9vw, 0.5rem)' }}>CHALLENGE</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOpenFriendProfile(f)}
                      className="flex min-w-0 items-center justify-center gap-1.5 overflow-hidden border-2 border-sky-400/70 bg-sky-950/70 px-2.5 py-2 font-pixel-title text-[7px] tracking-tight text-sky-200 hover:border-sky-300 sm:gap-2 sm:px-3 sm:text-[8px]"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                      <span className="truncate">VIEW PROFILE</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Create New Weekly Challenge */}
      <form
        ref={challengeFormRef}
        data-tutorial="rivals-form"
        onSubmit={handleCreateChallenge}
        className="rpg-window-steel space-y-3 p-4"
      >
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

                {c.status === 'completed' && (
                  <div className="flex items-center gap-1.5 border border-emerald-500/30 bg-emerald-950/40 px-2.5 py-1 text-xs text-emerald-200">
                    <Coins className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span>Title, trophy relic &amp; guild gold bounty claimed</span>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-lg font-bold text-white">{c.p1_name}</span>
                    <span className="font-pixel-title text-[9px] text-emerald-300">
                      {c.p1_current_progress}/{c.p1_goal_target} ({p1Pct}%)
                    </span>
                  </div>
                  <div className="rpg-bar-track">
                    <div className="rpg-bar-fill-hp" style={{ width: `${p1Pct}%` }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-lg font-bold text-white">{c.p2_name}</span>
                    <span className="font-pixel-title text-[9px] text-sky-300">
                      {c.p2_current_progress}/{c.p2_goal_target} ({p2Pct}%)
                    </span>
                  </div>
                  <div className="rpg-bar-track">
                    <div className="rpg-bar-fill-xp" style={{ width: `${p2Pct}%` }} />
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

      {/* Friend Profile Modal */}
      {inspectedFriend && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/90 p-4 sm:items-center">
          <div
            className="rpg-window max-h-[82vh] w-full max-w-md space-y-4 overflow-y-auto p-4 text-slate-100"
            style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
          >
            <div className="flex items-center justify-between border-b-2 border-slate-700 pb-2.5">
              <h3 className="font-pixel-title text-[10px] text-amber-300">
                ADVENTURER DOSSIER
              </h3>
              <button
                type="button"
                onClick={() => setInspectedFriend(null)}
                className="rpg-window-steel p-1 text-slate-300 hover:text-white"
                aria-label="Close friend profile"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center border-2 border-amber-300 bg-slate-950">
                <PixelHeroAvatar
                  avatarClass={inspectedFriend.avatar_class}
                  avatarColor={inspectedFriend.avatar_color}
                  bodyType={inspectedFriend.body_type}
                  skinTone={inspectedFriend.skin_tone}
                  hairStyle={inspectedFriend.hair_style}
                  className="h-14 w-14"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate font-pixel-title text-xs text-amber-200">
                  {inspectedFriend.username.toUpperCase()}
                </div>
                <div className="mt-1 flex items-center gap-1 text-sm text-amber-300">
                  <Crown className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {inspectedFriend.active_title || 'Novice Adventurer'}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1 text-xs text-emerald-300">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    LV.{inspectedFriend.level} • {inspectedFriend.current_biome} •{' '}
                    {formatDistance(
                      Number(inspectedFriend.total_distance_km || 0),
                      unitPrefs.distanceUnit,
                      1
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center">
              {[
                { label: 'ATK', val: inspectedFriend.attack },
                { label: 'DEF', val: inspectedFriend.defense },
                { label: 'SPD', val: inspectedFriend.speed },
                { label: 'STA', val: inspectedFriend.stamina },
              ].map((s) => (
                <div key={s.label} className="border-2 border-slate-700 bg-slate-950 py-2">
                  <div className="font-pixel-title text-[7px] text-slate-400">{s.label}</div>
                  <div className="mt-1 font-pixel-title text-[10px] text-white">{s.val}</div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="font-pixel-title text-[8px] text-amber-300">
                RECENT WORKOUTS
              </div>
              {loadingFriendLogs ? (
                <p className="text-sm text-slate-400">Loading recent workouts...</p>
              ) : friendRecentLogs.length === 0 ? (
                <p className="border-2 border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-400">
                  No public workout logs found yet.
                </p>
              ) : (
                friendRecentLogs.map((log, i) => (
                  <div
                    key={log.remote_id ?? `${log.created_at}-${i}`}
                    className="flex items-center justify-between border-2 border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                  >
                    <span className="truncate font-bold text-white">{log.exercise_name}</span>
                    <span className="shrink-0 font-pixel-title text-[8px] text-emerald-300">
                      +{log.xp_earned} XP
                    </span>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                const name = inspectedFriend.username;
                setInspectedFriend(null);
                handleChallengeFriend(name);
              }}
              className="rpg-btn-gold flex w-full items-center justify-center gap-2.5 px-4 py-3 text-[9px]"
            >
              <Swords className="h-5 w-5 shrink-0" />
              <span>CHALLENGE TO WEEKLY RACE</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};