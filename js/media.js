
import { supabase } from "./supabase.js";

async function getLoggedInUser() {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) throw new Error("Please login first.");

  return user;
}

function validateFile(file, type) {
  if (!file) throw new Error("Please select a file.");

  if (type === "image" && !file.type.startsWith("image/")) {
    throw new Error("Please select an image.");
  }

  if (type === "video" && !file.type.startsWith("video/")) {
    throw new Error("Please select a video.");
  }

  const maxSize = type === "image"
    ? 10 * 1024 * 1024
    : 50 * 1024 * 1024;

  if (file.size > maxSize) {
    throw new Error(
      type === "image"
        ? "Image must be smaller than 10 MB."
        : "Video must be smaller than 50 MB."
    );
  }
}

async function uploadFile(file, folder, type) {
  validateFile(file, type);

  const user = await getLoggedInUser();
  const extension = file.name.split(".").pop().toLowerCase();
  const path = `${user.id}/${folder}-${crypto.randomUUID()}.${extension}`;

  const { data, error } = await supabase.storage
    .from("chat-media")
    .upload(path, file, {
      contentType: file.type,
      upsert: false
    });

  if (error) throw error;

  const { data: urlData } = supabase.storage
    .from("chat-media")
    .createSignedUrl(data.path, 60 * 60);

  if (!urlData?.signedUrl) {
    throw new Error("Could not create a media link.");
  }

  return {
    path: data.path,
    url: urlData.signedUrl,
    type
  };
}

export async function uploadPhoto(file) {
  return uploadFile(file, "photo", "image");
}

export async function uploadVideo(file) {
  return uploadFile(file, "video", "video");
}

export async function sendMediaMessage(receiverId, file, type) {
  const user = await getLoggedInUser();

  if (!receiverId || receiverId === user.id) {
    throw new Error("Invalid receiver.");
  }

  if (!["image", "video"].includes(type)) {
    throw new Error("Unsupported media type.");
  }

  const uploaded = await uploadFile(file, type, type);

  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_id: user.id,
      receiver_id: receiverId,
      message_type: type,
      content: "",
      media_url: uploaded.path
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function createVideoStatus(file, caption = "") {
  const user = await getLoggedInUser();

  validateFile(file, "video");

  const extension = file.name.split(".").pop().toLowerCase();
  const path = `${user.id}/status-${crypto.randomUUID()}.${extension}`;

  const { data: uploaded, error: uploadError } = await supabase.storage
    .from("status-videos")
    .upload(path, file, {
      contentType: file.type,
      upsert: false
    });

  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from("statuses")
    .insert({
      user_id: user.id,
      video_url: uploaded.path,
      caption: String(caption).slice(0, 300)
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getActiveStatuses() {
  const { data, error } = await supabase
    .from("statuses")
    .select(`
      id,
      user_id,
      video_url,
      caption,
      created_at,
      expires_at,
      profiles(username, display_name, avatar_url)
    `)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getMediaUrl(path, bucket = "chat-media") {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 60 * 60);

  if (error) throw error;
  return data.signedUrl;
}
