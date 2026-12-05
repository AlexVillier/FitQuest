import React, { useCallback, useEffect, useState } from 'react';
import { Shield, Sword, Sparkles, CheckCircle2, Circle } from 'lucide-react';
import { db, type LocalInventoryItem, type PlayerProfile } from '../db/fitquestDb';
import { supabase } from '../lib/supabase';

interface GearScreenProps {
  profile: PlayerProfile;
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>;
}

const RARITY_STYLES: Record<LocalInventoryItem['rarity'], string> = {
  Common: 'border-slate-600 text-slate-300 bg-slate-800/70',
  Uncommon: 'border-emerald-500/40 text-emerald-300 bg-emerald-950/40',
  Rare: 'border-sky-500/40 text-sky-300 bg-sky-950/40',
  Epic: 'border-purple-500/40 text-purple-300 bg-purple-950/40',
  Mythic: 'border-amber-500/50 text-amber-300 bg-amber-950/40',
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

      // Unequip other items in the same slot if equipping this one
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

      // Adjust player stat cleanly on toggle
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
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight">Equipment & Loot</h2>
          <p className="text-xs text-slate-400">
            {equippedCount} equipped • Defeat bosses to earn higher rarity drops
          </p>
        </div>
        <Shield className="h-5 w-5 text-amber-400" />
      </div>

      {/* Slot Filter Tabs */}
      <div className="mb-4 grid grid-cols-4 gap-1.5 rounded-2xl bg-slate-900 p-1 ring-1 ring-white/10">
        {(['all', 'weapon', 'armor', 'trinket'] as const).map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => setSlotFilter(slot)}
            className={`rounded-xl py-2 text-xs font-bold capitalize transition ${
              slotFilter === slot
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {slot}
          </button>
        ))}
      </div>

      {/* Inventory List */}
      {visibleItems.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-slate-900/50 p-8 text-center">
          <Sparkles className="mx-auto mb-2 h-8 w-8 text-slate-500" />
          <p className="text-sm font-bold text-slate-300">No gear in this slot yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Switch to Adventure mode and log exercises to defeat bosses for loot drops.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const rarityClass = RARITY_STYLES[item.rarity] ?? RARITY_STYLES.Common;
            return (
              <div
                key={item.local_id ?? `${item.item_name}-${item.bonus_value}`}
                className={`flex items-center justify-between rounded-2xl border p-3.5 transition ${
                  item.equipped
                    ? 'border-amber-400/50 bg-slate-900 shadow-lg shadow-amber-500/10'
                    : 'border-white/10 bg-slate-900/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 ring-1 ring-white/10">
                    {item.slot === 'weapon' ? (
                      <Sword className="h-5 w-5 text-rose-400" />
                    ) : (
                      <Shield className="h-5 w-5 text-sky-400" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-white">
                        {item.item_name}
                      </span>
                      <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${rarityClass}`}>
                        {item.rarity}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-emerald-400">
                      +{item.bonus_value} {item.bonus_stat.toUpperCase()}{' '}
                      <span className="capitalize text-slate-400">• {item.slot}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyId === item.local_id}
                  onClick={() => void handleToggleEquip(item)}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    item.equipped
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {item.equipped ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Equipped
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4" />
                      Equip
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