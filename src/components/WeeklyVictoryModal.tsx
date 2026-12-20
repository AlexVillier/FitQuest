import React from 'react';
import { Trophy, Crown, Sparkles, Coins } from 'lucide-react';
import type { WeeklyVictoryReward } from '../lib/weeklyReward';
import { PixelShieldIcon, PixelSwordIcon } from './PixelArt';

interface WeeklyVictoryModalProps {
  reward: WeeklyVictoryReward | null;
  onClose: () => void;
}

export const WeeklyVictoryModal: React.FC<WeeklyVictoryModalProps> = ({
  reward,
  onClose,
}) => {
  if (!reward) return null;

  const { titleAwarded, goldAwarded, bonusItem } = reward;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 px-4">
      <div className="rpg-window w-full max-w-md p-5 text-slate-100">
        {/* Header Banner */}
        <div className="mb-4 flex items-center justify-center gap-2 text-center">
          <Trophy className="h-5 w-5 text-amber-300 animate-pixel-bob" />
          <h2 className="font-pixel-title text-xs text-amber-300">
            WEEKLY DUEL CONQUERED!
          </h2>
          <Trophy className="h-5 w-5 text-amber-300 animate-pixel-bob" />
        </div>

        {/* Parchment Reward Scroll */}
        <div className="rpg-parchment space-y-4 p-4">
          <p className="text-center text-lg font-bold leading-snug text-[#2a1a0e]">
            You reached 100% of your weekly goal! The Guild bestows upon you:
          </p>

          {/* Earned Title & Gold Bounty */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="border-2 border-[#7c4d1e] bg-[#ead3a3] p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 font-pixel-title text-[8px] text-[#5c3612]">
                <Crown className="h-3.5 w-3.5 text-amber-800" />
                <span>TITLE UNLOCKED</span>
              </div>
              <div className="mt-1.5 font-pixel-title text-[10px] text-amber-950">
                “{titleAwarded}”
              </div>
            </div>

            <div className="border-2 border-[#7c4d1e] bg-[#2a1a0e] p-3 text-center text-amber-100">
              <div className="flex items-center justify-center gap-1.5 font-pixel-title text-[8px] text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                <span>GUILD BOUNTY</span>
              </div>
              <div className="mt-1.5 font-pixel-title text-xs text-amber-300">
                +{goldAwarded}G
              </div>
            </div>
          </div>

          {/* Bonus Relic Drop */}
          <div className="border-2 border-[#7c4d1e] bg-[#2a1a0e] p-3 text-amber-100">
            <div className="mb-2 flex items-center gap-1.5 font-pixel-title text-[8px] text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>TROPHY RELIC ADDED TO ARMORY</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-amber-400/60 bg-slate-950">
                {bonusItem.slot === 'weapon' ? (
                  <PixelSwordIcon className="h-7 w-7" />
                ) : (
                  <PixelShieldIcon className="h-7 w-7" />
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-pixel-title text-[9px] text-amber-300">
                    [{bonusItem.rarity}]
                  </span>
                  <span className="text-lg font-bold text-white">
                    {bonusItem.item_name}
                  </span>
                </div>
                <div className="mt-0.5 font-pixel-title text-[9px] text-emerald-300">
                  +{bonusItem.bonus_value} {bonusItem.bonus_stat.toUpperCase()} [
                  {bonusItem.slot}]
                </div>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rpg-btn-gold mt-4 w-full py-3.5"
        >
          CLAIM & CONTINUE
        </button>
      </div>
    </div>
  );
};