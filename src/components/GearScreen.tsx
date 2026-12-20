import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sparkles, CheckSquare, Square, Coins, ShoppingBag } from 'lucide-react';
import { db, type LocalInventoryItem, type PlayerProfile } from '../db/fitquestDb';
import { calculateSellPrice, generateShopListings, SELL_VALUE_RATIO, type ShopGearListing } from '../lib/gameEngine';
import { supabase } from '../lib/supabase';
import { PixelShieldIcon, PixelSwordIcon } from './PixelArt';

interface GearScreenProps {
  profile: PlayerProfile;
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>;
}

type GearViewMode = 'armory' | 'shop';

const RARITY_BADGES: Record<LocalInventoryItem['rarity'], string> = {
  Common: 'border-slate-500 text-slate-300 bg-slate-900',
  Uncommon: 'border-emerald-400 text-emerald-300 bg-emerald-950',
  Rare: 'border-sky-400 text-sky-300 bg-sky-950',
  Epic: 'border-purple-400 text-purple-300 bg-purple-950',
  Mythic: 'border-amber-300 text-amber-300 bg-amber-950',
};

function deduplicateInventory(rows: LocalInventoryItem[]): LocalInventoryItem[] {
  const byRemoteId = new Map<string, LocalInventoryItem>();
  const byFallbackKey = new Map<string, LocalInventoryItem>();
  const result: LocalInventoryItem[] = [];

  const pickBetter = (current: LocalInventoryItem, candidate: LocalInventoryItem) => {
    if (candidate.equipped !== current.equipped) {
      return candidate.equipped ? candidate : current;
    }
    const currentId = current.local_id ?? 0;
    const candidateId = candidate.local_id ?? 0;
    return candidateId > currentId ? candidate : current;
  };

  for (const row of rows) {
    if (row.remote_id) {
      const existing = byRemoteId.get(row.remote_id);
      byRemoteId.set(row.remote_id, existing ? pickBetter(existing, row) : row);
      continue;
    }

    const fallbackKey = `${row.user_id}|${row.item_name}|${row.slot}|${row.rarity}|${row.bonus_stat}|${row.bonus_value}`;
    const existing = byFallbackKey.get(fallbackKey);
    byFallbackKey.set(fallbackKey, existing ? pickBetter(existing, row) : row);
  }

  result.push(...byRemoteId.values(), ...byFallbackKey.values());
  return result;
}

export const GearScreen: React.FC<GearScreenProps> = ({ profile, updateProfile }) => {
  const [viewMode, setViewMode] = useState<GearViewMode>('armory');
  const [items, setItems] = useState<LocalInventoryItem[]>([]);
  const [slotFilter, setSlotFilter] = useState<'all' | LocalInventoryItem['slot']>('all');
  const [equipError, setEquipError] = useState<string | null>(null);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const goldBalance = Number(profile.gold ?? 0);
  const shopListings = useMemo(() => generateShopListings(profile.level), [profile.level]);

  const loadInventory = useCallback(async () => {
    let localItems = await db.inventory
      .where('user_id')
      .equals(profile.id)
      .reverse()
      .toArray();

    const remoteToLocalId = new Map<string, number>();
    const claimedLocalIds = new Set<number>();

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

          const matchingLocal =
            existingLocalId !== undefined && !claimedLocalIds.has(existingLocalId)
              ? localItems.find((i) => i.local_id === existingLocalId)
              : localItems.find(
                  (i) =>
                    i.local_id !== undefined &&
                    !claimedLocalIds.has(i.local_id) &&
                    !i.remote_id &&
                    i.item_name === remoteRow.item_name &&
                    i.slot === remoteRow.slot &&
                    Number(i.bonus_value) === Number(remoteRow.bonus_value)
                );

          const remotePurchasePrice =
            remoteRow.purchase_price === null || remoteRow.purchase_price === undefined
              ? null
              : Number(remoteRow.purchase_price);

          if (matchingLocal?.local_id) {
            claimedLocalIds.add(matchingLocal.local_id);
            if (matchingLocal.synced === 1) {
              await db.inventory.update(matchingLocal.local_id, {
                remote_id: remoteId,
                item_name: String(remoteRow.item_name),
                slot: remoteRow.slot as LocalInventoryItem['slot'],
                rarity: remoteRow.rarity as LocalInventoryItem['rarity'],
                bonus_stat: remoteRow.bonus_stat as LocalInventoryItem['bonus_stat'],
                bonus_value: Number(remoteRow.bonus_value),
                equipped: Boolean(remoteRow.equipped),
                purchase_price: remotePurchasePrice,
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
              purchase_price: remotePurchasePrice,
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

  const handleBuyListing = async (listing: ShopGearListing) => {
    setEquipError(null);
    if (profile.level < listing.min_level) {
      setEquipError(`Requires Hero Level ${listing.min_level}.`);
      return;
    }
    if (goldBalance < listing.price) {
      setEquipError('Not enough gold. Defeat bosses in Adventure mode to earn more.');
      return;
    }

    setBuyingId(listing.id);
    try {
      const nextGold = goldBalance - listing.price;
      await updateProfile({ gold: nextGold });

      const newItem: LocalInventoryItem = {
        user_id: profile.id,
        item_name: listing.item_name,
        slot: listing.slot,
        rarity: listing.rarity,
        bonus_stat: listing.bonus_stat,
        bonus_value: listing.bonus_value,
        purchase_price: listing.price,
        equipped: false,
        synced: 0,
      };

      const localId = await db.inventory.add(newItem);

      if (navigator.onLine) {
        const { data, error } = await supabase
          .from('inventory')
          .insert({
            user_id: profile.id,
            item_name: newItem.item_name,
            slot: newItem.slot,
            rarity: newItem.rarity,
            bonus_stat: newItem.bonus_stat,
            bonus_value: newItem.bonus_value,
            purchase_price: newItem.purchase_price,
            equipped: false,
          })
          .select('id')
          .single();

        if (!error && data) {
          await db.inventory.update(localId, {
            remote_id: String(data.id),
            synced: 1,
          });
        }
      }

      await loadInventory();
      setViewMode('armory');
    } finally {
      setBuyingId(null);
    }
  };

  const visibleItems =
    slotFilter === 'all' ? items : items.filter((item) => item.slot === slotFilter);

  const visibleListings =
    slotFilter === 'all'
      ? shopListings
      : shopListings.filter((entry) => entry.slot === slotFilter);

  const equippedCount = items.filter((i) => i.equipped).length;

  const [itemPendingSell, setItemPendingSell] = useState<LocalInventoryItem | null>(null);
  const [selling, setSelling] = useState(false);

  const handleConfirmSell = async () => {
    if (!itemPendingSell) return;
    if (itemPendingSell.equipped) {
      setEquipError('Unequip this item before selling it.');
      setItemPendingSell(null);
      return;
    }

    setEquipError(null);
    setSelling(true);

    try {
      const sellValue = calculateSellPrice(itemPendingSell, profile.level);
      const nextGold = goldBalance + sellValue;

      // 1. Optimistically remove from UI
      setItems((prev) =>
        prev.filter(
          (i) =>
            !(
              (itemPendingSell.local_id !== undefined && i.local_id === itemPendingSell.local_id) ||
              (itemPendingSell.remote_id !== undefined && i.remote_id === itemPendingSell.remote_id)
            )
        )
      );

      // 2. Delete from Dexie
      if (itemPendingSell.local_id !== undefined) {
        await db.inventory.delete(itemPendingSell.local_id);
      }

      // 3. Award gold (syncs or queues gold_delta offline)
      await updateProfile({ gold: nextGold });

      // 4. Delete from Supabase if online and synced
      if (navigator.onLine && itemPendingSell.remote_id) {
        const { error: deleteErr } = await supabase
          .from('inventory')
          .delete()
          .eq('id', itemPendingSell.remote_id)
          .eq('user_id', profile.id);

        if (deleteErr) {
          setEquipError(`Sold for ${sellValue}G locally, but failed to sync removal.`);
        }
      }

      setItemPendingSell(null);
    } catch (err) {
      setEquipError(err instanceof Error ? err.message : 'Could not sell item.');
      await loadInventory();
    } finally {
      setSelling(false);
    }
  };

  return (
    <div className="min-h-full px-4 pb-28 pt-4 text-slate-100">
      <div data-tutorial="gear-header" className="rpg-window mb-4 flex items-center justify-between gap-2 p-4">
        <div>
          <h2 className="font-pixel-title text-xs text-amber-300">
            {viewMode === 'armory' ? 'ARMORY & LOOT' : 'GUILD SHOP'}
          </h2>
          <p className="mt-1 text-base text-slate-300">
            {viewMode === 'armory'
              ? `${equippedCount} equipped • Buy scaled gear in Shop`
              : `Gear scaled to LV.${profile.level}`}
          </p>
        </div>
        <div className="flex items-center gap-1.5 border-2 border-amber-400/70 bg-amber-950/90 px-2.5 py-1.5 font-pixel-title text-[9px] text-amber-300">
          <Coins className="h-4 w-4 shrink-0" />
          <span>{goldBalance}G</span>
        </div>
      </div>

      {/* Armory vs. Shop Toggle */}
      <div className="rpg-window-steel mb-3 grid grid-cols-2 gap-1 p-1">
        <button
          type="button"
          onClick={() => setViewMode('armory')}
          className={`flex items-center justify-center gap-1.5 py-2 font-pixel-title text-[9px] transition ${
            viewMode === 'armory'
              ? 'border-2 border-amber-200 bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <PixelShieldIcon className="h-4 w-4" />
          <span>ARMORY</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('shop')}
          className={`flex items-center justify-center gap-1.5 py-2 font-pixel-title text-[9px] transition ${
            viewMode === 'shop'
              ? 'border-2 border-amber-200 bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShoppingBag className="h-4 w-4" />
          <span>SHOP</span>
        </button>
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

      {viewMode === 'armory' ? (
        visibleItems.length === 0 ? (
          <div className="rpg-window-steel p-8 text-center">
            <Sparkles className="mx-auto mb-2 h-8 w-8 text-amber-400" />
            <p className="font-pixel-title text-[10px] text-slate-200">EMPTY SATCHEL</p>
            <p className="mt-2 text-lg text-slate-400">
              Defeat bosses for gold, then visit the Shop tab to buy gear.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleItems.map((item, idx) => {
              const badgeClass = RARITY_BADGES[item.rarity] ?? RARITY_BADGES.Common;
              const rowKey = item.local_id ?? item.remote_id ?? `${item.item_name}-${idx}`;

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

                  <div className="flex shrink-0 items-center gap-1.5">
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

                    {!item.equipped && (
                      <button
                        type="button"
                        onClick={() => setItemPendingSell(item)}
                        className="flex shrink-0 items-center gap-1 border-2 border-amber-500/70 bg-amber-950/70 px-2 py-2 font-pixel-title text-[8px] text-amber-200 hover:border-amber-300"
                        aria-label={`Sell ${item.item_name}`}
                      >
                        <Coins className="h-3.5 w-3.5 shrink-0" />
                        <span>{calculateSellPrice(item, profile.level)}G</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {visibleListings.map((listing) => {
            const badgeClass = RARITY_BADGES[listing.rarity];
            const lockedByLevel = profile.level < listing.min_level;
            const cantAfford = goldBalance < listing.price;
            const disabled = lockedByLevel || cantAfford || buyingId === listing.id;

            return (
              <div
                key={listing.id}
                className="rpg-window-steel flex items-center justify-between gap-2 p-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-slate-500 bg-slate-950">
                    {listing.slot === 'weapon' ? (
                      <PixelSwordIcon className="h-7 w-7" />
                    ) : (
                      <PixelShieldIcon className="h-7 w-7" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-lg font-bold text-white">
                        {listing.item_name}
                      </span>
                      <span
                        className={`border px-1.5 py-0.5 font-pixel-title text-[8px] ${badgeClass}`}
                      >
                        {listing.rarity}
                      </span>
                    </div>
                    <div className="mt-0.5 font-pixel-title text-[9px] text-emerald-300">
                      +{listing.bonus_value} {listing.bonus_stat.toUpperCase()}{' '}
                      <span className="text-slate-400">[{listing.slot}]</span>
                    </div>
                    {lockedByLevel && (
                      <div className="mt-0.5 font-pixel-title text-[7px] text-rose-300">
                        REQ LV.{listing.min_level}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void handleBuyListing(listing)}
                  className="rpg-btn-gold flex shrink-0 items-center gap-1 px-3 py-2 text-[8px] disabled:opacity-50"
                >
                  <Coins className="h-3.5 w-3.5 shrink-0" />
                  <span>{buyingId === listing.id ? '...' : `${listing.price}G`}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {itemPendingSell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 px-4">
          <div className="rpg-window w-full max-w-sm space-y-4 p-4 text-slate-100">
            <div className="flex items-center justify-between border-b-2 border-slate-700 pb-2">
              <h3 className="font-pixel-title text-[10px] text-amber-300">
                SELL GEAR?
              </h3>
              <button
                type="button"
                disabled={selling}
                onClick={() => setItemPendingSell(null)}
                className="border border-slate-500 bg-slate-900 px-2 py-1 font-pixel-title text-[8px] text-slate-200 hover:text-white disabled:opacity-50"
              >
                CANCEL
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-base text-slate-200">
                Sell{' '}
                <span className="font-bold text-white">
                  {itemPendingSell.item_name}
                </span>{' '}
                for{' '}
                <span className="font-bold text-amber-300">
                  {calculateSellPrice(itemPendingSell, profile.level)}G
                </span>
                ?
              </p>
              <p className="text-sm text-slate-400">
                This cannot be undone.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={selling}
                onClick={() => setItemPendingSell(null)}
                className="border-2 border-slate-600 bg-slate-900 py-2.5 font-pixel-title text-[8px] text-slate-200 hover:border-slate-400 disabled:opacity-50"
              >
                KEEP
              </button>
              <button
                type="button"
                disabled={selling}
                onClick={() => void handleConfirmSell()}
                className="rpg-btn-gold py-2.5 text-[8px] disabled:opacity-50"
              >
                {selling ? 'SELLING...' : `SELL (+${calculateSellPrice(itemPendingSell, profile.level)}G)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};