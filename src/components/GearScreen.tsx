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

function deduplicateInventory(rows: LocalInventoryItem[]): LocalInventoryItem[] {
  const seenRemoteIds = new Set<string>();
  const seenKeys = new Set<string>();
  const result: LocalInventoryItem[] = [];

  for (const row of rows) {
    if (row.remote_id) {
      if (seenRemoteIds.has(row.remote_id)) continue;
      seenRemoteIds.add(row.remote_id);
    }

    const fallbackKey = `${row.user_id}|${row.item_name}|${row.slot}|${row.rarity}|${row.bonus_stat}|${row.bonus_value}`;
    if (!row.remote_id && seenKeys.has(fallbackKey)) continue;
    seenKeys.add(fallbackKey);

    result.push(row);
  }

  return result;
}

export const GearScreen: React.FC<GearScreenProps> = ({ profile, updateProfile }) => {
  const [items, setItems] = useState<LocalInventoryItem[]>([]);
  const [slotFilter, setSlotFilter] = useState<'all' | LocalInventoryItem['slot']>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [equipError, setEquipError] = useState<string | null>(null);

  const loadInventory = useCallback(async () => {
    let localItems = await db.inventory
      .where('user_id')
      .equals(profile.id)
      .reverse()
      .toArray();

    // Clean up any accidental duplicate local records for the same remote_id
    const remoteToLocalId = new Map<string, number>();
    for (const row of localItems) {
      if (!row.local_id) continue;
      if (row.remote_id) {
        if (remoteToLocalId.has(row.remote_id)) {
          await db.inventory.delete(row.local_id);
        } else {
          remoteToLocalId.set(row.remote_id, row.local_id);
        }
      }
    }

    if (navigator.onLine) {
      const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .eq('user_id', profile.id);

      if (!error && data) {
        for (const remoteRow of data) {
          const remoteId = String(remoteRow.id);
          const existingLocalId = remoteToLocalId.get(remoteId);

          // Match unsynced local item with identical stats if remote_id wasn't linked yet
          const matchingLocal =
            existingLocalId !== undefined
              ? localItems.find((i) => i.local_id === existingLocalId)
              : localItems.find(
                  (i) =>
                    !i.remote_id &&
                    i.item_name === remoteRow.item_name &&
                    i.slot === remoteRow.slot &&
                    Number(i.bonus_value) === Number(remoteRow.bonus_value)
                );

          if (matchingLocal?.local_id) {
            // Preserve local state if unsynced; otherwise sync from server
            if (matchingLocal.synced === 1) {
              await db.inventory.update(matchingLocal.local_id, {
                remote_id: remoteId,
                item_name: String(remoteRow.item_name),
                slot: remoteRow.slot as LocalInventoryItem['slot'],
                rarity: remoteRow.rarity as LocalInventoryItem['rarity'],
                bonus_stat: remoteRow.bonus_stat as LocalInventoryItem['bonus_stat'],
                bonus_value: Number(remoteRow.bonus_value),
                equipped: Boolean(remoteRow.equipped),
                synced: 1,
              });
            } else {
              await db.inventory.update(matchingLocal.local_id, {
                remote_id: remoteId,
              });
            }
            remoteToLocalId.set(remoteId, matchingLocal.local_id);
          } else {
            const newLocalId = await db.inventory.add({
              remote_id: remoteId,
              user_id: String(remoteRow.user_id),
              item_name: String(remoteRow.item_name),
              slot: remoteRow.slot as LocalInventoryItem['slot'],
              rarity: remoteRow.rarity as LocalInventoryItem['rarity'],
              bonus_stat: remoteRow.bonus_stat as LocalInventoryItem['bonus_stat'],
              bonus_value: Number(remoteRow.bonus_value),
              equipped: Boolean(remoteRow.equipped),
              synced: 1,
            });
            remoteToLocalId.set(remoteId, newLocalId);
          }
        }
      }
    }

    localItems = await db.inventory
      .where('user_id')
      .equals(profile.id)
      .reverse()
      .toArray();

    setItems(deduplicateInventory(localItems));
  }, [profile.id]);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const handleToggleEquip = async (target: LocalInventoryItem) => {
    setEquipError(null);

    const willEquip = !target.equipped;
    const matchTarget = (item: LocalInventoryItem) =>
      (target.local_id !== undefined && item.local_id === target.local_id) ||
      (target.remote_id !== undefined && item.remote_id === target.remote_id) ||
      item === target;

    const previouslyEquippedInSlot = items.filter(
      (i) => i.slot === target.slot && i.equipped && !matchTarget(i)
    );

    // 1. Instant optimistic UI update (~0ms)
    setItems((prevItems) =>
      prevItems.map((item) => {
        if (matchTarget(item)) {
          return { ...item, equipped: willEquip, synced: 0 };
        }
        if (willEquip && item.slot === target.slot && item.equipped) {
          return { ...item, equipped: false, synced: 0 };
        }
        return item;
      })
    );

    try {
      let targetLocalId = target.local_id;
      if (!targetLocalId) {
        targetLocalId = await db.inventory.add({
          ...target,
          user_id: profile.id,
          equipped: willEquip,
          synced: 0,
        });
        setItems((prevItems) =>
          prevItems.map((item) =>
            matchTarget(item) ? { ...item, local_id: targetLocalId } : item
          )
        );
      } else {
        await db.inventory.update(targetLocalId, {
          equipped: willEquip,
          synced: 0,
        });
      }

      for (const prev of previouslyEquippedInSlot) {
        if (!prev.local_id) continue;
        await db.inventory.update(prev.local_id, {
          equipped: false,
          synced: 0,
        });
      }

      // Compute net stat change and apply immediately
      const statDeltas: Partial<Record<LocalInventoryItem['bonus_stat'], number>> = {};
      const addDelta = (stat: LocalInventoryItem['bonus_stat'], amount: number) => {
        statDeltas[stat] = (statDeltas[stat] ?? 0) + amount;
      };

      if (willEquip) {
        addDelta(target.bonus_stat, target.bonus_value);
        for (const prev of previouslyEquippedInSlot) {
          addDelta(prev.bonus_stat, -prev.bonus_value);
        }
      } else {
        addDelta(target.bonus_stat, -target.bonus_value);
      }

      const profilePatch: Partial<PlayerProfile> = {};
      if (statDeltas.hp) {
        const nextMax = Math.max(50, profile.hp_max + statDeltas.hp);
        profilePatch.hp_max = nextMax;
        profilePatch.hp_current = Math.min(
          nextMax,
          Math.max(1, profile.hp_current + statDeltas.hp)
        );
      }
      if (statDeltas.attack) {
        profilePatch.attack = Math.max(1, profile.attack + statDeltas.attack);
      }
      if (statDeltas.defense) {
        profilePatch.defense = Math.max(1, profile.defense + statDeltas.defense);
      }
      if (statDeltas.speed) {
        profilePatch.speed = Math.max(1, profile.speed + statDeltas.speed);
      }
      if (statDeltas.stamina) {
        profilePatch.stamina = Math.max(1, profile.stamina + statDeltas.stamina);
      }

      if (Object.keys(profilePatch).length > 0) {
        void updateProfile(profilePatch);
      }

      // Sync to Supabase in the background without blocking the UI
      if (navigator.onLine) {
        void (async () => {
          for (const prev of previouslyEquippedInSlot) {
            if (prev.remote_id) {
              const { error: unequipErr } = await supabase
                .from('inventory')
                .update({ equipped: false })
                .eq('id', prev.remote_id)
                .eq('user_id', profile.id);
              if (!unequipErr && prev.local_id) {
                await db.inventory.update(prev.local_id, { synced: 1 });
              }
            }
          }

          if (target.remote_id && targetLocalId) {
            const { error: supaErr } = await supabase
              .from('inventory')
              .update({ equipped: willEquip })
              .eq('id', target.remote_id)
              .eq('user_id', profile.id);
            if (!supaErr) {
              await db.inventory.update(targetLocalId, { synced: 1 });
            }
          }
        })();
      }
    } catch (err) {
      setEquipError(
        err instanceof Error ? err.message : 'Could not update equipment right now.'
      );
      await loadInventory();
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

      {equipError && (
        <div className="mb-3 border-2 border-rose-500 bg-rose-950 px-3 py-2 text-base font-bold text-rose-200">
          {equipError}
        </div>
      )}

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
          {visibleItems.map((item, idx) => {
            const badgeClass = RARITY_BADGES[item.rarity] ?? RARITY_BADGES.Common;
            const rowKey = item.local_id ?? item.remote_id ?? `${item.item_name}-${idx}`;
            const isBusy = busyId !== null && busyId === item.local_id;

            return (
              <div
                key={rowKey}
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
                      <span
                        className={`border px-1.5 py-0.5 font-pixel-title text-[8px] ${badgeClass}`}
                      >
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
                  onClick={() => void handleToggleEquip(item)}
                  className={
                    item.equipped
                      ? 'rpg-btn-gold flex shrink-0 items-center gap-1 px-2.5 py-2 text-[9px]'
                      : 'flex shrink-0 items-center gap-1 border-2 border-slate-400 bg-slate-900 px-2.5 py-2 font-pixel-title text-[9px] text-slate-200 shadow-[0_3px_0_0_#05040a] transition-[transform,background-color,border-color,color] duration-75 hover:border-amber-300 active:translate-y-[2px] active:border-amber-200 active:bg-amber-500 active:text-slate-950 active:shadow-[0_1px_0_0_#7a4608]'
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