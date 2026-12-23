import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  ScrollText,
  Lock,
  CheckCircle2,
  Coins,
  Sparkles,
  CalendarDays,
  Clock,
} from 'lucide-react';
import type {
  LocalQuestBoardEntry,
  PlayerProfile,
  QuestCadence,
  QuestDifficulty,
} from '../db/fitquestDb';
import {
  acceptQuestOffer,
  claimQuestReward,
  getDailyPeriodKey,
  getWeeklyPeriodKey,
  syncQuestBoard,
} from '../lib/questBoard';
import {
  formatDistance,
  formatWeight,
  getUnitPreferences,
  UNIT_PREFS_CHANGE_EVENT,
  type UnitPreferences,
} from '../lib/units';
import { PixelShieldIcon, PixelSwordIcon } from './PixelArt';

interface QuestBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PlayerProfile;
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>;
}

const DIFFICULTY_META: Record<
  QuestDifficulty,
  { label: string; badgeClass: string; order: number }
> = {
  easy: {
    label: 'EASY',
    badgeClass: 'border-emerald-400 bg-emerald-950 text-emerald-300',
    order: 0,
  },
  medium: {
    label: 'MEDIUM',
    badgeClass: 'border-amber-400 bg-amber-950 text-amber-300',
    order: 1,
  },
  hard: {
    label: 'HARD',
    badgeClass: 'border-rose-400 bg-rose-950 text-rose-300',
    order: 2,
  },
};

function formatQuestMetric(
  value: number,
  metricType: LocalQuestBoardEntry['metric_type'],
  unitPrefs: UnitPreferences
): string {
  if (metricType === 'distance_km') {
    return formatDistance(value, unitPrefs.distanceUnit, 1);
  }
  if (metricType === 'weight') {
    return formatWeight(value, unitPrefs.weightUnit, 1);
  }
  if (metricType === 'reps') {
    return `${Math.round(value)} REPS`;
  }
  return String(Math.round(value * 10) / 10);
}

export const QuestBoardModal: React.FC<QuestBoardModalProps> = ({
  isOpen,
  onClose,
  profile,
  updateProfile,
}) => {
  const [cadence, setCadence] = useState<QuestCadence>('daily');
  const [quests, setQuests] = useState<LocalQuestBoardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unitPrefs, setUnitPrefs] = useState<UnitPreferences>(() => getUnitPreferences());

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<UnitPreferences>).detail;
      if (detail) setUnitPrefs(detail);
    };
    window.addEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(UNIT_PREFS_CHANGE_EVENT, onChange);
  }, []);

  const refreshBoard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const entries = await syncQuestBoard(profile);
      setQuests(entries);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load quest board.');
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    if (!isOpen) return;
    void refreshBoard();
  }, [isOpen, refreshBoard]);

  if (!isOpen) return null;

  const activePeriodKey =
    cadence === 'daily' ? getDailyPeriodKey() : getWeeklyPeriodKey();

  const visibleQuests = quests
    .filter((q) => q.cadence === cadence && q.period_key === activePeriodKey)
    .sort(
      (a, b) =>
        (DIFFICULTY_META[a.difficulty]?.order ?? 99) -
        (DIFFICULTY_META[b.difficulty]?.order ?? 99)
    );

  const lockedQuest = visibleQuests.find(
    (q) => q.status === 'accepted' || q.status === 'completed' || q.status === 'claimed'
  );

  const handleAccept = async (quest: LocalQuestBoardEntry) => {
    setBusyId(quest.id);
    setErrorMsg(null);
    try {
      await acceptQuestOffer(quest);
      await refreshBoard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not accept quest.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClaim = async (quest: LocalQuestBoardEntry) => {
    setBusyId(quest.id);
    setErrorMsg(null);
    try {
      await claimQuestReward(quest, profile, updateProfile);
      await refreshBoard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not claim reward.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/90 sm:items-center">
      <div
        className="rpg-window flex max-h-[88vh] w-full max-w-md flex-col p-4 text-slate-100"
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
      >
        {/* Header */}
        <div className="mb-3 flex shrink-0 items-center justify-between border-b-2 border-slate-700 pb-2.5">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-pixel-title text-xs text-amber-300">QUEST BOARD</h2>
              <p className="font-pixel-title text-[7px] text-slate-400">
                {cadence === 'daily'
                  ? `DAILY RESET • ${activePeriodKey}`
                  : `WEEKLY RESET • ${activePeriodKey}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rpg-window-steel p-1.5 text-slate-300 hover:text-white"
            aria-label="Close quest board"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Daily / Weekly Switcher */}
        <div className="rpg-window-steel mb-3 grid shrink-0 grid-cols-2 gap-1 p-1">
          <button
            type="button"
            onClick={() => setCadence('daily')}
            className={`flex items-center justify-center gap-1.5 py-2 font-pixel-title text-[9px] transition ${
              cadence === 'daily'
                ? 'border-2 border-amber-200 bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>DAILY</span>
          </button>
          <button
            type="button"
            onClick={() => setCadence('weekly')}
            className={`flex items-center justify-center gap-1.5 py-2 font-pixel-title text-[9px] transition ${
              cadence === 'weekly'
                ? 'border-2 border-sky-200 bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>WEEKLY</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-3 shrink-0 border-2 border-rose-500 bg-rose-950 px-3 py-2 text-sm font-bold text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Quest Cards */}
        <div className="flex-1 space-y-3 overflow-y-auto pr-0.5">
          {loading && visibleQuests.length === 0 ? (
            <div className="rpg-window-steel p-6 text-center font-pixel-title text-[9px] text-slate-400">
              POSTING CONTRACTS...
            </div>
          ) : (
            visibleQuests.map((quest) => {
              const meta = DIFFICULTY_META[quest.difficulty];
              const isLockedOut = Boolean(lockedQuest && lockedQuest.id !== quest.id);
              const isAccepted = quest.status === 'accepted';
              const isCompleted = quest.status === 'completed';
              const isClaimed = quest.status === 'claimed';
              const pct = Math.min(
                100,
                Math.round((quest.current_value / Math.max(1, quest.target_value)) * 100)
              );

              return (
                <div
                  key={quest.id}
                  className={`${
                    isAccepted || isCompleted ? 'rpg-window' : 'rpg-window-steel'
                  } space-y-2.5 p-3.5 ${isLockedOut ? 'opacity-55' : ''}`}
                >
                  {/* Top Row: Difficulty & Status */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`border px-2 py-0.5 font-pixel-title text-[8px] ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>

                    {isClaimed ? (
                      <span className="inline-flex items-center gap-1 border border-emerald-400/70 bg-emerald-950 px-2 py-0.5 font-pixel-title text-[7px] text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>CLAIMED</span>
                      </span>
                    ) : isCompleted ? (
                      <span className="inline-flex items-center gap-1 border border-amber-300 bg-amber-950 px-2 py-0.5 font-pixel-title text-[7px] text-amber-300">
                        <Sparkles className="h-3 w-3" />
                        <span>READY</span>
                      </span>
                    ) : isAccepted ? (
                      <span className="border border-sky-400/70 bg-sky-950 px-2 py-0.5 font-pixel-title text-[7px] text-sky-300">
                        ACTIVE
                      </span>
                    ) : isLockedOut ? (
                      <span className="inline-flex items-center gap-1 border border-slate-600 bg-slate-900 px-2 py-0.5 font-pixel-title text-[7px] text-slate-400">
                        <Lock className="h-3 w-3" />
                        <span>LOCKED</span>
                      </span>
                    ) : (
                      <span className="font-pixel-title text-[7px] text-slate-400">
                        AVAILABLE
                      </span>
                    )}
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h3 className="text-lg font-bold text-white">{quest.title}</h3>
                    <p className="mt-0.5 text-sm text-slate-300">{quest.description}</p>
                  </div>

                  {/* Progress Bar (shown once accepted) */}
                  {(isAccepted || isCompleted || isClaimed) && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between font-pixel-title text-[8px]">
                        <span className="text-slate-400">PROGRESS</span>
                        <span
                          className={
                            isCompleted || isClaimed ? 'text-emerald-300' : 'text-sky-300'
                          }
                        >
                          {formatQuestMetric(quest.current_value, quest.metric_type, unitPrefs)} /{' '}
                          {formatQuestMetric(quest.target_value, quest.metric_type, unitPrefs)} ({pct}%)
                        </span>
                      </div>
                      <div className="rpg-bar-track">
                        <div
                          className={
                            isCompleted || isClaimed ? 'rpg-bar-fill-hp' : 'rpg-bar-fill-xp'
                          }
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Rewards Preview */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-700/80 pt-2">
                    <span className="inline-flex items-center gap-1 border border-amber-400/60 bg-amber-950/90 px-2 py-0.5 font-pixel-title text-[8px] text-amber-300">
                      <Coins className="h-3 w-3 shrink-0" />
                      <span>+{quest.reward_gold}G</span>
                    </span>

                    {quest.reward_item && (
                      <span className="inline-flex items-center gap-1 border border-purple-400/60 bg-purple-950/80 px-2 py-0.5 font-pixel-title text-[8px] text-purple-200">
                        {quest.reward_item.slot === 'weapon' ? (
                          <PixelSwordIcon className="h-3 w-3 shrink-0" />
                        ) : (
                          <PixelShieldIcon className="h-3 w-3 shrink-0" />
                        )}
                        <span>
                          [{quest.reward_item.rarity}] {quest.reward_item.item_name} (+
                          {quest.reward_item.bonus_value}{' '}
                          {(quest.reward_item.bonus_stat ?? 'stat').toUpperCase()})
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Action Button */}
                  {isCompleted ? (
                    <button
                      type="button"
                      disabled={busyId === quest.id}
                      onClick={() => void handleClaim(quest)}
                      className="rpg-btn-gold w-full py-2.5 text-[9px] disabled:opacity-50"
                    >
                      {busyId === quest.id ? 'CLAIMING...' : 'CLAIM REWARD'}
                    </button>
                  ) : !isAccepted && !isClaimed && !isLockedOut ? (
                    <button
                      type="button"
                      disabled={busyId === quest.id}
                      onClick={() => void handleAccept(quest)}
                      className="rpg-btn-gold w-full py-2.5 text-[9px] disabled:opacity-50"
                    >
                      {busyId === quest.id ? 'ACCEPTING...' : 'ACCEPT QUEST'}
                    </button>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};