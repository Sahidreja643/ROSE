
import { supabase } from "./supabase.js";

export async function searchUsers(searchText) {
  const query = String(searchText || "").trim();

  if (query.length < 2) return [];

  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Please log in.");

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio")
    .neq("id", authData.user.id)
    .or(
      `username.ilike.%${query}%,display_name.ilike.%${query}%`
    )
    .limit(30);

  if (error) throw error;

  return data || [];
}

export async function getUserProfile(userId) {
  if (!userId) throw new Error("User ID is required.");

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio, birth_year")
    .eq("id", userId)
    .single();

  if (error) throw error;

  return data;
}

export async function sendFriendRequest(receiverId) {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;

  const senderId = authData.user?.id;

  if (!senderId) throw new Error("Please log in.");
  if (senderId === receiverId) {
    throw new Error("You cannot add yourself.");
  }

  const { data, error } = await supabase
    .from("friend_requests")
    .insert({
      sender_id: senderId,
      receiver_id: receiverId
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function getFriendRequests() {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;

  const userId = authData.user?.id;
  if (!userId) throw new Error("Please log in.");

  const { data, error } = await supabase
    .from("friend_requests")
    .select("*")
    .eq("receiver_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data || [];
}

export async function acceptFriendRequest(requestId) {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;

  const userId = authData.user?.id;
  if (!userId) throw new Error("Please log in.");

  const { data, error } = await supabase
    .from("friend_requests")
    .update({ status: "accepted" })
    .eq("id", requestId)
    .eq("receiver_id", userId)
    .eq("status", "pending")
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function rejectFriendRequest(requestId) {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;

  const userId = authData.user?.id;
  if (!userId) throw new Error("Please log in.");

  const { data, error } = await supabase
    .from("friend_requests")
    .update({ status: "rejected" })
    .eq("id", requestId)
    .eq("receiver_id", userId)
    .eq("status", "pending")
    .select()
    .single();

  if (error) throw error;

  return data;
}
