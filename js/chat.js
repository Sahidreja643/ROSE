
import { supabase } from "./supabase.js";

async function getLoggedInUser() {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) throw new Error("Please login first.");

  return user;
}

export async function sendMessage(receiverId, message) {
  const user = await getLoggedInUser();
  const text = String(message || "").trim();

  if (!receiverId || receiverId === user.id) {
    throw new Error("Invalid receiver.");
  }

  if (!text) {
    throw new Error("Message cannot be empty.");
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_id: user.id,
      receiver_id: receiverId,
      message_type: "text",
      content: text
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getConversation(otherUserId, limit = 50) {
  const user = await getLoggedInUser();

  if (!otherUserId) {
    throw new Error("Select a user first.");
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .or(
      `and(sender_id.eq.${user.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${user.id})`
    )
    .order("created_at", { ascending: true })
    .limit(safeLimit);

  if (error) throw error;
  return data || [];
}

export function subscribeToMessages(callback) {
  let channel;

  getLoggedInUser()
    .then((user) => {
      channel = supabase
        .channel(`rose-messages-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `receiver_id=eq.${user.id}`
          },
          (payload) => callback(payload.new)
        )
        .subscribe();
    })
    .catch((error) => {
      console.error("Message subscription failed:", error);
    });

  return () => {
    if (channel) {
      supabase.removeChannel(channel);
    }
  };
}

export async function markMessageAsRead(messageId) {
  const user = await getLoggedInUser();

  const { data, error } = await supabase
    .from("messages")
    .update({ is_read: true })
    .eq("id", messageId)
    .eq("receiver_id", user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getMyRecentChats() {
  const user = await getLoggedInUser();

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw error;

  const latestByPerson = new Map();

  for (const message of data || []) {
    const otherId =
      message.sender_id === user.id
        ? message.receiver_id
        : message.sender_id;

    if (!latestByPerson.has(otherId)) {
      latestByPerson.set(otherId, message);
    }
  }

  return Array.from(latestByPerson.entries()).map(
    ([userId, lastMessage]) => ({
      userId,
      lastMessage
    })
  );
}
