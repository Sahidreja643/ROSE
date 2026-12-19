
import { supabase } from "./supabase.js";

export async function searchUsers(searchText) {
  const query = String(searchText || "").trim();

  if (query.length < 2) {
    return [];
  }

  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please login first.");

  const safeQuery = query.replace(/[,%()]/g, "");

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio")
    .neq("id", user.id)
    .or(
      `username.ilike.%${safeQuery}%,display_name.ilike.%${safeQuery}%`
    )
    .limit(30);

  if (error) throw error;

  return data || [];
}

export async function getUserProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio, birth_year")
    .eq("id", userId)
    .single();

  if (error) throw error;

  return data;
}

export async function sendFriendRequest(receiverId) {
  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please login first.");

  if (!receiverId || receiverId === user.id) {
    throw new Error("Invalid friend request.");
  }

  const { data, error } = await supabase
    .from("friend_requests")
    .insert({
      sender_id: user.id,
      receiver_id: receiverId,
      status: "pending"
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("Friend request already exists.");
    }
    throw error;
  }

  return data;
}

export async function getMyFriendRequests() {
  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please login first.");

  const { data, error } = await supabase
    .from("friend_requests")
    .select(`
      id,
      sender_id,
      receiver_id,
      status,
      created_at,
      sender:profiles!friend_requests_sender_id_fkey(
        username,
        display_name,
        avatar_url
      )
    `)
    .eq("receiver_id", user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data || [];
}

export async function respondToFriendRequest(
  requestId,
  accepted
) {
  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please login first.");

  const newStatus = accepted ? "accepted" : "rejected";

  const { data, error } = await supabase
    .from("friend_requests")
    .update({ status: newStatus })
    .eq("id", requestId)
    .eq("receiver_id", user.id)
    .eq("status", "pending")
    .select()
    .single();

  if (error) throw error;

  return data;
}
