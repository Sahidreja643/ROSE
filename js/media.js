
import { supabase } from "./supabase.js";
import APP_CONFIG from "./config.js";

async function getUserId() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Please log in.");
  return data.user.id;
}

function validateFile(file, allowedTypes, maxSize) {
  if (!(file instanceof File)) {
    throw new Error("Please select a file.");
  }

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Unsupported file type.");
  }

  if (file.size > maxSize) {
    throw new Error("File is too large.");
  }
}

export async function uploadChatMedia(file) {
  validateFile(
    file,
    ["image/jpeg", "image/png", "image/webp", "image/gif",
     "video/mp4", "video/webm"],
    50 * 1024 * 1024
  );

  const userId = await getUserId();
  const isVideo = file.type.startsWith("video/");
  const folder = isVideo ? "videos" : "images";
  const extension = file.name.split(".").pop()?.toLowerCase() || "bin";
  const path = `${userId}/${folder}/${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from(APP_CONFIG.STORAGE_BUCKETS.CHAT_MEDIA)
    .upload(path, file, {
      contentType: file.type,
      upsert: false
    });

  if (error) throw error;

  return {
    path,
    type: isVideo ? "video" : "image"
  };
}

export async function createVideoStatus(file, caption = "") {
  validateFile(
    file,
    ["video/mp4", "video/webm"],
    50 * 1024 * 1024
  );

  const userId = await getUserId();
  const extension = file.name.split(".").pop()?.toLowerCase() || "mp4";
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(APP_CONFIG.STORAGE_BUCKETS.STATUS_VIDEOS)
    .upload(path, file, {
      contentType: file.type,
      upsert: false
    });

  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from("statuses")
    .insert({
      user_id: userId,
      video_path: path,
      caption: String(caption).trim().slice(0, 300)
    })
    .select()
    .single();

  if (error) {
    await supabase.storage
      .from(APP_CONFIG.STORAGE_BUCKETS.STATUS_VIDEOS)
      .remove([path]);
    throw error;
  }

  return data;
}

export async function getActiveStatuses() {
  const { data, error } = await supabase
    .from("statuses")
    .select(`
      id,
      user_id,
      video_path,
      caption,
      created_at,
      expires_at,
      profiles (
        username,
        display_name,
        avatar_url
      )
    `)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data || [];
}

export async function getMediaUrl(bucket, path) {
  const allowedBuckets = Object.values(
    APP_CONFIG.STORAGE_BUCKETS
  );

  if (!allowedBuckets.includes(bucket)) {
    throw new Error("Invalid storage bucket.");
  }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 3600);

  if (error) throw error;

  return data.signedUrl;
}
