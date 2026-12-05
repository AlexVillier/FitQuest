import React, { useCallback, useEffect, useState } from 'react';
import { Sparkles, CheckSquare, Square } from 'lucide-react';
import { db, type LocalInventoryItem, type PlayerProfile } from '../db/fitquestDb';
import { supabase } from '../lib/supabase';
import { PixelShieldIcon, PixelSwordIcon } from './PixelArt';

interface GearScreenProps {
  profile: PlayerProfile;
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>;
}

const RARITY_BADGES: Record<LocalInventoryItem['rarity'], string> = {
  Common: 'border-slate-500 text-slate-300 bg-slate-900',
  Uncommon: 'border-emerald-400 text-emerald-300 bg-emerald-950',
  Rare: 'border-sky-400 text-sky-300 bg-sky-950',
  Epic: 'border-purple-400 text-purple-300 bg-purple-950',
  Mythic: 'border-amber-300 text-amber-300 bg-amber-950',
};

export const GearScreen: React.FC<GearScreenProps> = ({ profile, updateProfile }) => {
  const [items, setItems] = useState<LocalInventoryItem[]>([]);
  const [slotFilter, setSlotFilter] = useState<'all' | LocalInventoryItem['slot']>('all');
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadInventory = useCallback(async () => {
    const localItems = await db.inventory
      .where('user_id')
      .equals(profile.id)
      .reverse()
      .toArray();

    setItems(localItems);

    if (navigator.onLine) {
      const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .eq('user_id', profile.id);

      if (!error && data && data.length > 0) {
        const unsynced = localItems.filter((i) => i.synced === 0);
        const merged: LocalInventoryItem[] = [
          ...unsynced,
          ...data.map((row) => ({
            remote_id: row.id as string,
            user_id: row.user_id as string,
            item_name: row.item_name as string,
            slot: row.slot as LocalInventoryItem['slot'],
            rarity: row.rarity as LocalInventoryItem['rarity'],
            bonus_stat: row.bonus_stat as LocalInventoryItem['bonus_stat'],
            bonus_value: Number(row.bonus_value),
            equipped: Boolean(row.equipped),
            synced: 1,
          })),
        ];
        setItems(merged);
      }
    }
  }, [profile.id]);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const handleToggleEquip = async (target: LocalInventoryItem) => {
    if (!target.local_id) return;
    setBusyId(target.local_id);

    try {
      const willEquip = !target.equipped;
      const sameSlotItems = items.filter((i) => i.slot === target.slot);

      const updatedList = items.map((item) => {
        if (item.local_id === target.local_id) {
          return { ...item, equipped: willEquip, synced: 0 };
        }
        if (willEquip && item.slot === target.slot && item.equipped) {
          return { ...item, equipped: false, synced: 0 };
        }
        return item;
      });

      setItems(updatedList);

      for (const slotItem of sameSlotItems) {
        if (!slotItem.local_id) continue;
        const nextEquipped =
          slotItem.local_id === target.local_id
            ? willEquip
            : willEquip
              ? false
              : slotItem.equipped;

        await db.inventory.update(slotItem.local_id, {
          equipped: nextEquipped,
          synced: 0,
        });

        if (navigator.onLine && slotItem.remote_id) {
          await supabase
            .from('inventory')
            .update({ equipped: nextEquipped })
            .eq('id', slotItem.remote_id)
            .eq('user_id', profile.id);
          await db.inventory.update(slotItem.local_id, { synced: 1 });
        }
      }

      const delta = willEquip ? target.bonus_value : -target.bonus_value;
      if (target.bonus_stat === 'hp') {
        const nextMax = Math.max(50, profile.hp_max + delta);
        await updateProfile({
          hp_max: nextMax,
          hp_current: Math.min(nextMax, Math.max(1, profile.hp_current + delta)),
        });
      } else if (target.bonus_stat === 'attack') {
        await updateProfile({ attack: Math.max(1, profile.attack + delta) });
      } else if (target.bonus_stat === 'defense') {
        await updateProfile({ defense: Math.max(1, profile.defense + delta) });
      } else if (target.bonus_stat === 'speed') {
        await updateProfile({ speed: Math.max(1, profile.speed + delta) });
      } else if (target.bonus_stat === 'stamina') {
        await updateProfile({ stamina: Math.max(1, profile.stamina + delta) });
      }
    } finally {
      setBusyId(null);
    }
  };

  const visibleItems =
    slotFilter === 'all' ? items : items.filter((item) => item.slot === slotFilter);

  const equippedCount = items.filter((i) => i.equipped).length;

  return (
    <div className="min-h-full px-4 pb-28 pt-4 text-slate-100">
      <div className="rpg-window mb-4 flex items-center justify-between p-4">
        <div>
          <h2 className="font-pixel-title text-xs text-amber-300">ARMORY & LOOT</h2>
          <p className="mt-1 text-base text-slate-300">
            {equippedCount} equipped • Slay bosses for rare relics
          </p>
        </div>
        <PixelShieldIcon className="h-8 w-8" />
      </div>

      {/* Slot Filter Tabs */}
      <div className="rpg-window-steel mb-4 grid grid-cols-4 gap-1 p-1">
        {(['all', 'weapon', 'armor', 'trinket'] as const).map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => setSlotFilter(slot)}
            className={`py-2 font-pixel-title text-[9px] uppercase transition ${
              slotFilter === slot
                ? 'border-2 border-amber-200 bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {slot}
          </button>
        ))}
      </div>

      {/* Inventory List */}
      {visibleItems.length === 0 ? (
        <div className="rpg-window-steel p-8 text-center">
          <Sparkles className="mx-auto mb-2 h-8 w-8 text-amber-400" />
          <p className="font-pixel-title text-[10px] text-slate-200">EMPTY SATCHEL</p>
          <p className="mt-2 text-lg text-slate-400">
            Venture into Adventure mode and defeat bosses to claim loot.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const badgeClass = RARITY_BADGES[item.rarity] ?? RARITY_BADGES.Common;
            return (
              <div
                key={item.local_id ?? `${item.item_name}-${item.bonus_value}`}
                className={`${
                  item.equipped ? 'rpg-window' : 'rpg-window-steel'
                } flex items-center justify-between gap-2 p-3.5`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-slate-500 bg-slate-950">
                    {item.slot === 'weapon' ? (
                      <PixelSwordIcon className="h-7 w-7" />
                    ) : (
                      <PixelShieldIcon className="h-7 w-7" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold text-white">
                        {item.item_name}
                      </span>
                      <span className={`border px-1.5 py-0.5 font-pixel-title text-[8px] ${badgeClass}`}>
                        {item.rarity}
                      </span>
                    </div>
                    <div className="mt-0.5 font-pixel-title text-[9px] text-emerald-300">
                      +{item.bonus_value} {item.bonus_stat.toUpperCase()}{' '}
                      <span className="text-slate-400">[{item.slot}]</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyId === item.local_id}
                  onClick={() => void handleToggleEquip(item)}
                  className={
                    item.equipped
                      ? 'rpg-btn-gold flex shrink-0 items-center gap-1 px-2.5 py-2 text-[9px]'
                      : 'rpg-window-steel flex shrink-0 items-center gap-1 px-2.5 py-2 font-pixel-title text-[9px] text-slate-200'
                  }
                >
                  {item.equipped ? (
                    <>
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span>ON</span>
                    </>
                  ) : (
                    <>
                      <Square className="h-3.5 w-3.5" />
                      <span>EQUIP</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};