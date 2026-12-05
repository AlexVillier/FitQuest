import React from 'react';
import { Swords, Shield, Users, Plus } from 'lucide-react';

export type AppTab = 'quest' | 'gear' | 'rivals';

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
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-slate-950/95 px-6 pt-2 backdrop-blur-md"
      style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto flex max-w-md items-center justify-between">
        <button
          type="button"
          onClick={() => onSelectTab('quest')}
          className={`flex flex-col items-center gap-1 py-1 text-xs font-bold transition ${
            activeTab === 'quest' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Swords className="h-5 w-5" />
          <span>Quest</span>
        </button>

        {/* Center Raised Quick-Log Button */}
        <button
          type="button"
          onClick={onOpenLogger}
          aria-label="Log workout"
          className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-orange-400 text-slate-950 shadow-lg shadow-amber-500/30 ring-4 ring-slate-950 active:scale-95"
        >
          <Plus className="h-7 w-7 stroke-[2.75]" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('gear')}
          className={`flex flex-col items-center gap-1 py-1 text-xs font-bold transition ${
            activeTab === 'gear' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Shield className="h-5 w-5" />
          <span>Gear</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('rivals')}
          className={`flex flex-col items-center gap-1 py-1 text-xs font-bold transition ${
            activeTab === 'rivals' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Users className="h-5 w-5" />
          <span>Rivals</span>
        </button>
      </div>
    </nav>
  );
};