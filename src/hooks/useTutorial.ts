import { useCallback, useEffect, useState } from 'react';
import type { AppTab } from '../components/BottomTabBar';

export interface TutorialStep {
  id: string;
  tab: AppTab;
  targetSelector?: string; // matches [data-tutorial="..."]
  advanceOnTargetTap?: boolean;
  advanceOnTab?: AppTab;
  allowTargetInteraction?: boolean;
  openLoggerModal?: boolean;
  dialogPosition?: 'top' | 'bottom';
  title: string;
  body: string;
}

export const FITQUEST_TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    tab: 'quest',
    openLoggerModal: false,
    title: 'WELCOME TO FITQUEST!',
    body: 'FitQuest turns real workouts into RPG progress. Every logged session earns XP, builds your five hero stats, and deals damage to realm bosses or trains attributes directly.',
  },
  {
    id: 'quest-modes',
    tab: 'quest',
    targetSelector: '[data-tutorial="quest-modes"]',
    advanceOnTargetTap: false,
    openLoggerModal: false,
    title: 'ADVENTURE VS. DOJO',
    body: 'Choose Adventure to attack current biome bosses and earn travel distance toward new realms, or switch to Dojo when you want a 2.5x XP surge on a specific stat.',
  },
  {
    id: 'log-workout',
    tab: 'quest',
    targetSelector: '[data-tutorial="log-workout-btn"]',
    advanceOnTargetTap: true,
    allowTargetInteraction: true,
    openLoggerModal: false,
    title: 'OPEN THE STRIKE LOGGER',
    body: 'Tap LOG EXERCISE & STRIKE (or the center + button) to record a set or session. Beating your recent effort baseline triggers a 1.5x Critical Hit on boss damage.',
  },
  {
    id: 'logger-category',
    tab: 'quest',
    targetSelector: '[data-tutorial="logger-category"]',
    openLoggerModal: true,
    dialogPosition: 'top',
    title: 'PICK MOVEMENT & TECHNIQUE',
    body: 'Select a category to match your primary stat—Upper Body (+ATK), Lower Body (+SPD), Cardio (+STA), Full Body (+DEF), or Core/Mobility (+HP)—then pick a preset or type your exercise.',
  },
  {
    id: 'logger-metrics',
    tab: 'quest',
    targetSelector: '[data-tutorial="logger-metrics"]',
    openLoggerModal: true,
    dialogPosition: 'top',
    title: 'ENTER EFFORT & STRIKE',
    body: 'Enter weight and reps for strength sets—or intensity (1-10) and minutes for cardio—plus optional distance in km. Tap EXECUTE STRIKE to deal damage and award XP.',
  },
  {
    id: 'nav-gear',
    tab: 'quest',
    targetSelector: '[data-tutorial="nav-gear"]',
    advanceOnTab: 'gear',
    allowTargetInteraction: true,
    openLoggerModal: false,
    title: 'VISIT THE ARMORY',
    body: 'Tap the GEAR tab in the bottom bar to inspect your inventory and equip loot won from boss battles.',
  },
  {
    id: 'gear-screen',
    tab: 'gear',
    targetSelector: '[data-tutorial="gear-header"]',
    openLoggerModal: false,
    title: 'ARMORY & EQUIPPING GEAR',
    body: 'Filter your relics by Weapon, Armor, or Trinket and tap EQUIP to wear an item—its stat bonus immediately adds to your hero’s combat power.',
  },
  {
    id: 'nav-rivals',
    tab: 'gear',
    targetSelector: '[data-tutorial="nav-rivals"]',
    advanceOnTab: 'rivals',
    allowTargetInteraction: true,
    openLoggerModal: false,
    title: 'OPEN GUILD RIVALS',
    body: 'Tap the RIVALS tab in the bottom bar to view active 1v1 weekly races or challenge a friend.',
  },
  {
    id: 'rivals-screen',
    tab: 'rivals',
    targetSelector: '[data-tutorial="rivals-form"]',
    openLoggerModal: false,
    dialogPosition: 'top',
    title: '1V1 WEEKLY RIVAL DUELS',
    body: 'Enter a friend’s exact username and set your weekly workout targets. Logging workouts advances your bar automatically—first to 100% wins a trophy relic and Guild Title.',
  },
  {
    id: 'nav-hero',
    tab: 'rivals',
    targetSelector: '[data-tutorial="nav-hero"]',
    advanceOnTab: 'profile',
    allowTargetInteraction: true,
    openLoggerModal: false,
    title: 'OPEN YOUR HERO SHEET',
    body: 'Tap the HERO tab in the bottom bar to view your full character sheet, equipped loadout, and customization options.',
  },
  {
    id: 'hero-screen',
    tab: 'profile',
    targetSelector: '[data-tutorial="hero-appearance"]',
    openLoggerModal: false,
    dialogPosition: 'top',
    title: 'CUSTOMIZE YOUR HERO',
    body: 'Switch your sprite class, armor crest color, equipped Guild Title, or primary fitness focus anytime—and tap REPLAY REALM TUTORIAL below whenever you want a refresher.',
  },
];

interface UseTutorialOptions {
  userId: string | undefined;
  setActiveTab: (tab: AppTab) => void;
  setLoggerOpen: (open: boolean) => void;
}

export function useTutorial({
  userId,
  setActiveTab,
  setLoggerOpen,
}: UseTutorialOptions) {
  const storageKey = userId ? `fitquest_tutorial_done_${userId}` : null;
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const applyStepEnvironment = useCallback(
    (step: TutorialStep) => {
      setActiveTab(step.tab);
      setLoggerOpen(Boolean(step.openLoggerModal));
    },
    [setActiveTab, setLoggerOpen]
  );

  useEffect(() => {
    if (!storageKey) return;
    const completed = localStorage.getItem(storageKey) === '1';
    if (!completed) {
      const firstStep = FITQUEST_TUTORIAL_STEPS[0];
      setStepIndex(0);
      applyStepEnvironment(firstStep);
      setIsOpen(true);
    }
  }, [storageKey, applyStepEnvironment]);

  const completeTutorial = useCallback(() => {
    if (storageKey) {
      localStorage.setItem(storageKey, '1');
    }
    setIsOpen(false);
    setStepIndex(0);
    setLoggerOpen(false);
    setActiveTab('quest');
  }, [storageKey, setActiveTab, setLoggerOpen]);

  const goToStep = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0) return;
      if (nextIdx >= FITQUEST_TUTORIAL_STEPS.length) {
        completeTutorial();
        return;
      }
      const nextStep = FITQUEST_TUTORIAL_STEPS[nextIdx];
      setStepIndex(nextIdx);
      applyStepEnvironment(nextStep);
    },
    [completeTutorial, applyStepEnvironment]
  );

  const nextStep = useCallback(() => {
    goToStep(stepIndex + 1);
  }, [goToStep, stepIndex]);

  const prevStep = useCallback(() => {
    goToStep(stepIndex - 1);
  }, [goToStep, stepIndex]);

  const restartTutorial = useCallback(() => {
    const firstStep = FITQUEST_TUTORIAL_STEPS[0];
    setStepIndex(0);
    applyStepEnvironment(firstStep);
    setIsOpen(true);
  }, [applyStepEnvironment]);

  return {
    isOpen,
    stepIndex,
    currentStep: FITQUEST_TUTORIAL_STEPS[stepIndex],
    totalSteps: FITQUEST_TUTORIAL_STEPS.length,
    nextStep,
    prevStep,
    skipTutorial: completeTutorial,
    restartTutorial,
  };
}