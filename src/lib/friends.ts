import { db, type LocalFriendship, type PlayerProfile } from '../db/fitquestDb';
import { supabase } from './supabase';

export interface FriendDirectoryEntry {
  friendshipId: string;
  otherUserId: string;
  direction: 'incoming' | 'outgoing' | 'friend';
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  profile: PlayerProfile;
}

export interface FriendsSnapshot {
  friends: FriendDirectoryEntry[];
  incomingRequests: FriendDirectoryEntry[];
  outgoingRequests: FriendDirectoryEntry[];
}

export async function searchAdventurersByUsername(
  query: string,
  currentUserId: string
): Promise<PlayerProfile[]> {
  const cleaned = query.trim();
  if (!cleaned) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .ilike('username', `%${cleaned}%`)
    .neq('id', currentUserId)
    .limit(12);

  if (error || !data) return [];
  return data as PlayerProfile[];
}

export async function loadFriendsSnapshot(currentUserId: string): Promise<FriendsSnapshot> {
  const { data: rows, error } = await supabase
    .from('friendships')
    .select('*')
    .or(`requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`)
    .order('updated_at', { ascending: false });

  if (error || !rows) {
    const cached = await db.friendships
      .filter((f) => f.requester_id === currentUserId || f.addressee_id === currentUserId)
      .toArray();
    return hydrateFromCachedFriendships(cached, currentUserId);
  }

  const typedRows = rows as Array<{
    id: string;
    requester_id: string;
    addressee_id: string;
    status: 'pending' | 'accepted' | 'declined';
    created_at: string;
    updated_at: string;
  }>;

  const localRecords: LocalFriendship[] = typedRows.map((r) => ({
    ...r,
    synced: 1,
  }));
  await db.friendships.bulkPut(localRecords);

  const otherIds = Array.from(
    new Set(
      typedRows.map((r) =>
        r.requester_id === currentUserId ? r.addressee_id : r.requester_id
      )
    )
  );

  let profilesMap = new Map<string, PlayerProfile>();
  if (otherIds.length > 0) {
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('*')
      .in('id', otherIds);

    if (profilesData) {
      const typedProfiles = profilesData as PlayerProfile[];
      await db.profiles.bulkPut(typedProfiles);
      profilesMap = new Map(typedProfiles.map((p) => [p.id, p]));
    }
  }

  const friends: FriendDirectoryEntry[] = [];
  const incomingRequests: FriendDirectoryEntry[] = [];
  const outgoingRequests: FriendDirectoryEntry[] = [];

  for (const row of typedRows) {
    const isRequester = row.requester_id === currentUserId;
    const otherUserId = isRequester ? row.addressee_id : row.requester_id;
    const friendProfile =
      profilesMap.get(otherUserId) ?? (await db.profiles.get(otherUserId));

    if (!friendProfile) continue;

    if (row.status === 'accepted') {
      friends.push({
        friendshipId: row.id,
        otherUserId,
        direction: 'friend',
        status: 'accepted',
        createdAt: row.created_at,
        profile: friendProfile,
      });
    } else if (row.status === 'pending') {
      if (isRequester) {
        outgoingRequests.push({
          friendshipId: row.id,
          otherUserId,
          direction: 'outgoing',
          status: 'pending',
          createdAt: row.created_at,
          profile: friendProfile,
        });
      } else {
        incomingRequests.push({
          friendshipId: row.id,
          otherUserId,
          direction: 'incoming',
          status: 'pending',
          createdAt: row.created_at,
          profile: friendProfile,
        });
      }
    }
  }

  return { friends, incomingRequests, outgoingRequests };
}

async function hydrateFromCachedFriendships(
  cached: LocalFriendship[],
  currentUserId: string
): Promise<FriendsSnapshot> {
  const friends: FriendDirectoryEntry[] = [];
  const incomingRequests: FriendDirectoryEntry[] = [];
  const outgoingRequests: FriendDirectoryEntry[] = [];

  for (const row of cached) {
    const isRequester = row.requester_id === currentUserId;
    const otherUserId = isRequester ? row.addressee_id : row.requester_id;
    const friendProfile = await db.profiles.get(otherUserId);
    if (!friendProfile) continue;

    if (row.status === 'accepted') {
      friends.push({
        friendshipId: row.id,
        otherUserId,
        direction: 'friend',
        status: 'accepted',
        createdAt: row.created_at,
        profile: friendProfile,
      });
    } else if (row.status === 'pending') {
      const entry: FriendDirectoryEntry = {
        friendshipId: row.id,
        otherUserId,
        direction: isRequester ? 'outgoing' : 'incoming',
        status: 'pending',
        createdAt: row.created_at,
        profile: friendProfile,
      };
      if (isRequester) outgoingRequests.push(entry);
      else incomingRequests.push(entry);
    }
  }

  return { friends, incomingRequests, outgoingRequests };
}

export async function sendFriendRequest(
  currentUserId: string,
  targetUserId: string
): Promise<{ ok: boolean; error?: string }> {
  if (currentUserId === targetUserId) {
    return { ok: false, error: 'You cannot add yourself as a friend.' };
  }

  const { data: existing } = await supabase
    .from('friendships')
    .select('*')
    .or(
      `and(requester_id.eq.${currentUserId},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${currentUserId})`
    )
    .maybeSingle();

  if (existing) {
    if (existing.status === 'accepted') {
      return { ok: false, error: 'Already in your friends list.' };
    }
    if (existing.status === 'pending') {
      if (existing.addressee_id === currentUserId) {
        return respondToFriendRequest(existing.id as string, 'accepted');
      }
      return { ok: false, error: 'Friend request already sent.' };
    }
    const { error } = await supabase
      .from('friendships')
      .update({
        requester_id: currentUserId,
        addressee_id: targetUserId,
        status: 'pending',
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  const { error } = await supabase.from('friendships').insert({
    requester_id: currentUserId,
    addressee_id: targetUserId,
    status: 'pending',
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function respondToFriendRequest(
  friendshipId: string,
  status: 'accepted' | 'declined'
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('friendships')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', friendshipId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function removeFriendship(
  friendshipId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from('friendships').delete().eq('id', friendshipId);
  if (error) return { ok: false, error: error.message };
  await db.friendships.delete(friendshipId);
  return { ok: true };
}