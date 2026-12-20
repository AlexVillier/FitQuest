import { db, type LocalInventoryItem, type LocalWeeklyChallenge, type PlayerProfile } from '../db/fitquestDb';
import { supabase } from './supabase';

export interface WeeklyVictoryReward {
  challengeId: string;
  titleAwarded: string;
  goldAwarded: number;
  bonusItem: LocalInventoryItem;
}

const GUILD_TITLES = [
  'Relentless Vanguard',
  'Oathkeeper of Iron',
  'Stridebreaker',
  'Unbroken Challenger',
  'Apex Ascendant',
  'Guild Champion',
];

const TROPHY_ITEMS: Array<{
  name: string;
  slot: LocalInventoryItem['slot'];
  stat: LocalInventoryItem['bonus_stat'];
}> = [
  { name: "Champion's Greatsword", slot: 'weapon', stat: 'attack' },
  { name: "Aegis of the Vanguard", slot: 'armor', stat: 'defense' },
  { name: "Hermes' Winged Anklet", slot: 'trinket', stat: 'speed' },
  { name: "Heartstone Medallion", slot: 'trinket', stat: 'stamina' },
  { name: "Crown of Vitality", slot: 'armor', stat: 'hp' },
];

export function calculateWeeklyGoldReward(
  challenge: LocalWeeklyChallenge,
  playerLevel: number,
  rarity: LocalInventoryItem['rarity']
): number {
  const safeLevel = Math.max(1, playerLevel);
  const targetSum = Math.max(
    1,
    Number(challenge.p1_goal_target || 0) + Number(challenge.p2_goal_target || 0)
  );
  const rarityBonus = rarity === 'Mythic' ? 1.5 : rarity === 'Epic' ? 1.25 : 1;
  const targetBonus = Math.min(2, 1 + Math.log10(targetSum + 1) * 0.35);

  return Math.max(35, Math.round((65 + safeLevel * 24) * rarityBonus * targetBonus));
}

export async function claimWeeklyChallengeVictory(
  challenge: LocalWeeklyChallenge,
  profile: PlayerProfile,
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>
): Promise<WeeklyVictoryReward> {
  // Pick deterministic title, relic & gold payout from challenge ID + player level
  const hash = challenge.id
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), profile.level);

  const titleAwarded = GUILD_TITLES[hash % GUILD_TITLES.length];
  const template = TROPHY_ITEMS[hash % TROPHY_ITEMS.length];

  const rarityRoll = hash % 10;
  const rarity: LocalInventoryItem['rarity'] =
    rarityRoll === 0 ? 'Mythic' : rarityRoll <= 3 ? 'Epic' : 'Rare';

  const rarityMultiplier = rarity === 'Mythic' ? 3 : rarity === 'Epic' ? 2 : 1.5;
  const bonusValue = Math.max(3, Math.round((3 + profile.level * 1.2) * rarityMultiplier));
  const goldAwarded = calculateWeeklyGoldReward(challenge, profile.level, rarity);

  const newItem: LocalInventoryItem = {
    user_id: profile.id,
    item_name: template.name,
    slot: template.slot,
    rarity,
    bonus_stat: template.stat,
    bonus_value: bonusValue,
    purchase_price: null,
    equipped: false,
    synced: 0,
  };

  const localId = await db.inventory.add(newItem);
  const savedItem: LocalInventoryItem = { ...newItem, local_id: localId };

  // Mark challenge reward as claimed locally
  await db.weeklyChallenges.put({
    ...challenge,
    status: 'completed',
    reward_claimed: 1,
  });

  // Apply earned title + gold reward in one profile update
  const nextGold = Number(profile.gold ?? 0) + goldAwarded;
  await updateProfile({
    active_title: titleAwarded,
    gold: nextGold,
  });

  // Push item to Supabase immediately if online
  if (navigator.onLine) {
    const { data, error } = await supabase
      .from('inventory')
      .insert({
        user_id: savedItem.user_id,
        item_name: savedItem.item_name,
        slot: savedItem.slot,
        rarity: savedItem.rarity,
        bonus_stat: savedItem.bonus_stat,
        bonus_value: savedItem.bonus_value,
        purchase_price: null,
        equipped: false,
      })
      .select('id')
      .single();

    if (!error && data && localId) {
      await db.inventory.update(localId, {
        synced: 1,
        remote_id: String(data.id),
      });
    }
  }

  return {
    challengeId: challenge.id,
    titleAwarded,
    goldAwarded,
    bonusItem: savedItem,
  };
}