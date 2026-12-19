
import { supabase } from "./supabase.js";
import APP_CONFIG from "./config.js";

export function calculateAge(birthYear) {
  const year = Number(birthYear);

  if (!Number.isInteger(year)) return null;

  const currentYear = new Date().getFullYear();

  if (year < 1900 || year > currentYear) return null;

  return currentYear - year;
}

export async function getMyProfile() {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Please log in.");

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authData.user.id)
    .single();

  if (error) throw error;

  return {
    ...data,
    age: calculateAge(data.birth_year)
  };
}

export async function updateMyProfile({
  displayName,
  birthYear,
  bio,
  avatarUrl
}) {
  const user = await getMyProfile();

  const updates = {};

  if (displayName !== undefined) {
    const name = String(displayName).trim();

    if (!name) throw new Error("Name cannot be empty.");

    updates.display_name = name;
  }

  if (birthYear !== undefined) {
    const year = Number(birthYear);

    if (!Number.isInteger(year) || year < 1900 ||
        year > new Date().getFullYear()) {
      throw new Error("Invalid birth year.");
    }

    updates.birth_year = year;
  }

  if (bio !== undefined) {
    const cleanBio = String(bio).trim();
    const wordCount = cleanBio
      ? cleanBio.split(/\s+/).length
      : 0;

    if (wordCount > APP_CONFIG.MAX_BIO_WORDS) {
      throw new Error("Bio cannot exceed 400 words.");
    }

    updates.bio = cleanBio;
  }

  if (avatarUrl !== undefined) {
    updates.avatar_url = avatarUrl;
  }

  if (Object.keys(updates).length === 0) {
    return user;
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) throw error;

  return {
    ...data,
    age: calculateAge(data.birth_year)
  };
}

export async function uploadProfilePhoto(file) {
  if (!(file instanceof File)) {
    throw new Error("Please select a photo.");
  }

  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files are allowed.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Photo must be 5 MB or smaller.");
  }

  const user = await getMyProfile();

  const extension =
    file.name.split(".").pop()?.toLowerCase() || "jpg";

  const path = `${user.id}/profile-${Date.now()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(APP_CONFIG.STORAGE_BUCKETS.PROFILE_PHOTOS)
    .upload(path, file, {
      upsert: true,
      contentType: file.type
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage
    .from(APP_CONFIG.STORAGE_BUCKETS.PROFILE_PHOTOS)
    .getPublicUrl(path);

  await updateMyProfile({
    avatarUrl: data.publicUrl
  });

  return data.publicUrl;
}
