import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerProfile } from '../db/fitquestDb';
import { evaluateCounterAttack, type CounterAttackResult } from '../lib/counterAttack';

interface UseCounterAttackCheckProps {
  profile: PlayerProfile | null;
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>;
}

export function useCounterAttackCheck({
  profile,
  updateProfile,
}: UseCounterAttackCheckProps) {
  const [counterAttackAlert, setCounterAttackAlert] = useState<CounterAttackResult | null>(null);
  const checkingRef = useRef(false);

  const runCheck = useCallback(async () => {
    if (!profile || checkingRef.current) return;

    checkingRef.current = true;
    try {
      const outcome = evaluateCounterAttack(profile);
      if (!outcome.triggered) return;

      await updateProfile({
        hp_current: outcome.newHpCurrent,
        last_workout_at: outcome.newLastWorkoutAt,
      });

      setCounterAttackAlert(outcome);
    } finally {
      checkingRef.current = false;
    }
  }, [profile, updateProfile]);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  // Re-check when switching back to the PWA tab or bringing iOS/Android app to foreground
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runCheck();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [runCheck]);

  return {
    counterAttackAlert,
    dismissCounterAttackAlert: () => setCounterAttackAlert(null),
    checkNow: runCheck,
  };
}