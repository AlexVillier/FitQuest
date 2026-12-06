import { db, type LocalInventoryItem, type LocalWeeklyChallenge, type PlayerProfile } from '../db/fitquestDb';
import { supabase } from './supabase';

export interface WeeklyVictoryReward {
  challengeId: string;
  titleAwarded: string;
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

export async function claimWeeklyChallengeVictory(
  challenge: LocalWeeklyChallenge,
  profile: PlayerProfile,
  updateProfile: (patch: Partial<PlayerProfile>) => Promise<void>
): Promise<WeeklyVictoryReward> {
  // Pick deterministic title & relic from challenge ID + player level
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

  const newItem: LocalInventoryItem = {
    user_id: profile.id,
    item_name: template.name,
    slot: template.slot,
    rarity,
    bonus_stat: template.stat,
    bonus_value: bonusValue,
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

  // Apply earned title to player profile
  await updateProfile({ active_title: titleAwarded });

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
        equipped: false,
      })
      .select('id')
      .single();

    if (!error && data && localId) {
      await db.inventory.update(localId, {
        synced: 1,
        remote_id: data.id as string,
      });
    }
  }

  return {
    challengeId: challenge.id,
    titleAwarded,
    bonusItem: savedItem,
  };
}