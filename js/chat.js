
import { supabase } from "./supabase.js";

async function getUserId() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;

  if (!data.user) {
    throw new Error("Please log in first.");
  }

  return data.user.id;
}

export async function sendMessage({
  receiverId,
  body = "",
  messageType = "text",
  mediaPath = null
}) {
  const senderId = await getUserId();

  if (!receiverId || receiverId === senderId) {
    throw new Error("Invalid chat recipient.");
  }

  const allowedTypes = ["text", "image", "video", "voice"];

  if (!allowedTypes.includes(messageType)) {
    throw new Error("Unsupported message type.");
  }

  if (messageType === "text" && !String(body).trim()) {
    throw new Error("Message cannot be empty.");
  }

  if (messageType !== "text" && !mediaPath) {
    throw new Error("Media file is missing.");
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_id: senderId,
      receiver_id: receiverId,
      message_type: messageType,
      body: messageType === "text" ? String(body).trim() : null,
      media_path: mediaPath
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function getConversation(otherUserId) {
  const userId = await getUserId();

  if (!otherUserId || otherUserId === userId) {
    throw new Error("Invalid conversation.");
  }

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .or(
      `and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`
    )
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) throw error;

  return data || [];
}

export function subscribeToMessages(callback) {
  let channel;

  getUserId()
    .then((userId) => {
      channel = supabase
        .channel(`rose-messages-${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `receiver_id=eq.${userId}`
          },
          (payload) => callback(payload.new)
        )
        .subscribe();
    })
    .catch((error) => {
      console.error("Message subscription error:", error);
    });

  return () => {
    if (channel) {
      supabase.removeChannel(channel);
    }
  };
}

export async function markMessageRead(messageId) {
  const userId = await getUserId();

  const { data, error } = await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("id", messageId)
    .eq("receiver_id", userId)
    .is("read_at", null)
    .select()
    .maybeSingle();

  if (error) throw error;

  return data;
}

export async function getRecentChats() {
  const userId = await getUserId();

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .or(
      `sender_id.eq.${userId},receiver_id.eq.${userId}`
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw error;

  const latestByUser = new Map();

  for (const message of data || []) {
    const otherId =
      message.sender_id === userId
        ? message.receiver_id
        : message.sender_id;

    if (!latestByUser.has(otherId)) {
      latestByUser.set(otherId, message);
    }
  }

  return Array.from(latestByUser.entries()).map(
    ([userId, lastMessage]) => ({
      userId,
      lastMessage
    })
  );
}
