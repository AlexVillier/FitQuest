import React from 'react';
import { Users, Plus, User } from 'lucide-react';
import { PixelShieldIcon, PixelSwordIcon } from './PixelArt';

export type AppTab = 'quest' | 'gear' | 'rivals' | 'profile';

interface BottomTabBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenLogger: () => void;
  tutorialActive?: boolean;
  highlightedTab?: AppTab;
  allowTabInteraction?: boolean;
  onTutorialTabAdvance?: () => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenLogger,
  tutorialActive = false,
  highlightedTab,
  allowTabInteraction = false,
  onTutorialTabAdvance,
}) => {
  const handleTabPress = (tab: AppTab) => {
    if (tutorialActive && (!allowTabInteraction || highlightedTab !== tab)) {
      return;
    }
    onSelectTab(tab);
    if (tutorialActive && highlightedTab === tab && onTutorialTabAdvance) {
      window.setTimeout(() => {
        onTutorialTabAdvance();
      }, 60);
    }
  };

  const tabHighlightClass = (tab: AppTab) =>
    tutorialActive && highlightedTab === tab
      ? 'border-2 border-amber-300 bg-amber-500/20 px-1.5 text-amber-300 animate-pulse'
      : activeTab === tab
        ? 'text-amber-300'
        : 'text-slate-400 hover:text-slate-200';

  return (
    <nav
      className="rpg-window-steel fixed bottom-0 left-0 right-0 z-30 border-x-0 border-b-0 px-4 pt-2"
      style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto flex max-w-md items-center justify-between">
        <button
          type="button"
          data-tutorial="nav-quest"
          onClick={() => handleTabPress('quest')}
          className={`flex flex-col items-center gap-1.5 py-1 transition ${tabHighlightClass('quest')}`}
        >
          <PixelSwordIcon className="h-5 w-5" />
          <span className="font-pixel-title text-[8px]">QUEST</span>
        </button>

        <button
          type="button"
          data-tutorial="nav-gear"
          onClick={() => handleTabPress('gear')}
          className={`flex flex-col items-center gap-1.5 py-1 transition ${tabHighlightClass('gear')}`}
        >
          <PixelShieldIcon className="h-5 w-5" />
          <span className="font-pixel-title text-[8px]">GEAR</span>
        </button>

        {/* Center Raised 16-Bit Quick-Log Button */}
        <button
          type="button"
          onClick={onOpenLogger}
          aria-label="Log workout"
          className="rpg-btn-gold -mt-7 flex h-14 w-14 items-center justify-center p-0"
        >
          <Plus className="h-7 w-7 stroke-[3]" />
        </button>

        <button
          type="button"
          data-tutorial="nav-rivals"
          onClick={() => handleTabPress('rivals')}
          className={`flex flex-col items-center gap-1.5 py-1 transition ${tabHighlightClass('rivals')}`}
        >
          <Users className="h-5 w-5" />
          <span className="font-pixel-title text-[8px]">RIVALS</span>
        </button>

        <button
          type="button"
          data-tutorial="nav-hero"
          onClick={() => handleTabPress('profile')}
          className={`flex flex-col items-center gap-1.5 py-1 transition ${tabHighlightClass('profile')}`}
        >
          <User className="h-5 w-5" />
          <span className="font-pixel-title text-[8px]">HERO</span>
        </button>
      </div>
    </nav>
  );
};