import React from 'react';
import { Users, Plus, User } from 'lucide-react';
import { PixelShieldIcon, PixelSwordIcon } from './PixelArt';

export type AppTab = 'quest' | 'gear' | 'rivals' | 'profile';

interface BottomTabBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenLogger: () => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenLogger,
}) => {
  return (
    <nav
      className="rpg-window-steel fixed bottom-0 left-0 right-0 z-40 border-x-0 border-b-0 px-4 pt-2"
      style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto flex max-w-md items-center justify-between">
        <button
          type="button"
          onClick={() => onSelectTab('quest')}
          className={`flex flex-col items-center gap-1.5 py-1 transition ${
            activeTab === 'quest' ? 'text-amber-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <PixelSwordIcon className="h-5 w-5" />
          <span className="font-pixel-title text-[8px]">QUEST</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('gear')}
          className={`flex flex-col items-center gap-1.5 py-1 transition ${
            activeTab === 'gear' ? 'text-amber-300' : 'text-slate-400 hover:text-slate-200'
          }`}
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
          onClick={() => onSelectTab('rivals')}
          className={`flex flex-col items-center gap-1.5 py-1 transition ${
            activeTab === 'rivals' ? 'text-amber-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="h-5 w-5" />
          <span className="font-pixel-title text-[8px]">RIVALS</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          className={`flex flex-col items-center gap-1.5 py-1 transition ${
            activeTab === 'profile' ? 'text-amber-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <User className="h-5 w-5" />
          <span className="font-pixel-title text-[8px]">HERO</span>
        </button>
      </div>
    </nav>
  );
};