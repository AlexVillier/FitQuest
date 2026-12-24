import { useCallback, useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { QuestBoardModal } from './components/QuestBoardModal';
import { WorkoutLoggerModal } from './components/WorkoutLoggerModal';
import { BottomTabBar, type AppTab } from './components/BottomTabBar';
import { GearScreen } from './components/GearScreen';
import { RivalsScreen } from './components/RivalsScreen';
import { QuestArena } from './components/QuestArena';
import { WeeklyVictoryModal } from './components/WeeklyVictoryModal';
import { ProfileScreen } from './components/ProfileScreen';
import { PwaInstallModal } from './components/PwaInstallModal';
import { TutorialOverlay } from './components/TutorialOverlay';
import { useAuthAndProfile } from './hooks/useAuthAndProfile';
import { useCounterAttackCheck } from './hooks/useCounterAttackCheck';
import { useTutorial } from './hooks/useTutorial';
import { useWorkoutLogger } from './hooks/useWorkoutLogger';
import { syncQuestBoard } from './lib/questBoard';

export function App() {
  const {
    profile,
    loading,
    error,
    signIn,
    signUp,
    signOut,
    updateProfile,
  } = useAuthAndProfile();
  const {
    logWorkout,
    logging,
    lastOutcome,
    clearOutcome,
    weeklyReward,
    clearWeeklyReward,
  } = useWorkoutLogger({ profile, updateProfile });

  const [activeTab, setActiveTab] = useState<AppTab>('quest');
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [questBoardOpen, setQuestBoardOpen] = useState(false);
  const [isAttacking, setIsAttacking] = useState(false);

  const handleLogWorkout = async (params: Parameters<typeof logWorkout>[0]) => {
    const outcome = await logWorkout(params);
    if (outcome && outcome.damageDealt > 0) {
      setIsAttacking(true);
      if ('vibrate' in navigator) navigator.vibrate([40, 30, 80]);
      setTimeout(() => setIsAttacking(false), 350);
    }
    if (profile) {
      void syncQuestBoard(profile);
    }
    return outcome;
  };

  const { counterAttackAlert, dismissCounterAttackAlert } = useCounterAttackCheck({
    profile,
    updateProfile,
  });

  const [pwaResolved, setPwaResolved] = useState(false);

  const tutorial = useTutorial({
    userId: pwaResolved ? profile?.id : undefined,
    setActiveTab,
    setLoggerOpen,
  });

  const handlePwaResolved = useCallback(() => {
    setPwaResolved(true);
  }, []);

  useEffect(() => {
    if (!profile) return;

    const runQuestSync = () => {
      void syncQuestBoard(profile);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runQuestSync();
      }
    };

    runQuestSync();
    window.addEventListener('online', runQuestSync);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('online', runQuestSync);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [profile?.id]);

  if (loading) {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0c0a18] px-5 text-center font-pixel-title text-xs text-amber-300"
        style={{
          paddingTop: 'calc(1.5rem + env(safe-area-inset-top))',
          paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
        }}
      >
        <img
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt="FitQuest — Fitness RPG"
          draggable={false}
          className="h-auto w-48 select-none drop-shadow-[0_6px_14px_rgba(254,181,1,0.22)] sm:w-56"
          style={{ imageRendering: 'pixelated' }}
        />
        <span>LOADING FITQUEST...</span>
      </div>
    );
  }

  if (!profile) {
    return (
      <AuthScreen error={error} loading={loading} onSignIn={signIn} onSignUp={signUp} />
    );
  }

  return (
    <div
      className="mx-auto min-h-screen max-w-md bg-slate-950 select-none"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      {counterAttackAlert?.triggered && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-3 rpg-window p-3.5 px-4 py-3 text-xs text-rose-100">
          <div>
            <div className="font-extrabold text-rose-300">
              {profile.enemy_name} Counter-Attacked! ({counterAttackAlert.missedWindows}d idle)
            </div>
            <div className="mt-0.5 text-rose-200/90">
              Took <strong>-{counterAttackAlert.damageTaken} HP</strong> after Defense mitigation.
              {counterAttackAlert.retreatedToCamp && ' You retreated to camp to recover.'}
            </div>
          </div>
          <button
            type="button"
            onClick={dismissCounterAttackAlert}
            className="shrink-0 rpg-btn-crimson px-3 py-1.5 text-[9px] font-bold text-rose-200"
          >
            OK
          </button>
        </div>
      )}

      {activeTab === 'quest' && (
        <QuestArena
          profile={profile}
          onToggleMode={(mode) => void updateProfile({ current_mode: mode })}
          onOpenLogger={() => setLoggerOpen(true)}
          onOpenQuestBoard={() => setQuestBoardOpen(true)}
          isAttacking={isAttacking}
          combatOutcome={lastOutcome}
        />
      )}

      {activeTab === 'gear' && (
        <GearScreen profile={profile} updateProfile={updateProfile} />
      )}

      {activeTab === 'rivals' && (
        <RivalsScreen profile={profile} />
      )}

      {activeTab === 'profile' && (
        <ProfileScreen
          profile={profile}
          onUpdateProfile={updateProfile}
          onSignOut={signOut}
          onRestartTutorial={tutorial.restartTutorial}
        />
      )}

      <QuestBoardModal
        isOpen={questBoardOpen}
        onClose={() => setQuestBoardOpen(false)}
        profile={profile}
        updateProfile={updateProfile}
      />

      <WorkoutLoggerModal
        isOpen={loggerOpen}
        userId={profile.id}
        onClose={() => setLoggerOpen(false)}
        onSubmit={handleLogWorkout}
        loading={logging}
        outcome={lastOutcome}
        onClearOutcome={clearOutcome}
      />

      <WeeklyVictoryModal
        reward={weeklyReward}
        onClose={clearWeeklyReward}
      />

      <TutorialOverlay
        isOpen={tutorial.isOpen}
        step={tutorial.currentStep}
        stepIndex={tutorial.stepIndex}
        totalSteps={tutorial.totalSteps}
        onNext={tutorial.nextStep}
        onPrev={tutorial.prevStep}
        onSkip={tutorial.skipTutorial}
      />

      <PwaInstallModal onResolved={handlePwaResolved} />

      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenLogger={() => setLoggerOpen(true)}
        tutorialActive={tutorial.isOpen}
        highlightedTab={tutorial.currentStep?.advanceOnTab}
        allowTabInteraction={Boolean(tutorial.currentStep?.allowTargetInteraction)}
        onTutorialTabAdvance={tutorial.nextStep}
      />
    </div>
  );
}

export default App;