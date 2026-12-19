
import { supabase } from "./supabase.js";
import { APP_CONFIG } from "./config.js";

export async function getMyProfile() {
  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please login first.");

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) throw error;
  return data;
}

export async function updateMyProfile({
  displayName,
  birthYear,
  bio,
  avatarUrl
}) {
  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please login first.");

  const name = String(displayName || "").trim();
  const year = Number(birthYear);
  const description = String(bio || "").trim();

  if (!name || name.length > APP_CONFIG.profile.maxDisplayNameLength) {
    throw new Error("Invalid display name.");
  }

  const currentYear = new Date().getFullYear();

  if (!Number.isInteger(year) || year < 1900 || year > currentYear) {
    throw new Error("Invalid birth year.");
  }

  const wordCount = description
    ? description.split(/\s+/).filter(Boolean).length
    : 0;

  if (wordCount > APP_CONFIG.profile.maxBioWords) {
    throw new Error("Bio cannot exceed 400 words.");
  }

  const updates = {
    display_name: name,
    birth_year: year,
    bio: description,
    updated_at: new Date().toISOString()
  };

  if (avatarUrl !== undefined) {
    updates.avatar_url = avatarUrl;
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export function calculateAge(birthYear) {
  const year = Number(birthYear);

  if (!Number.isInteger(year)) return null;

  const currentYear = new Date().getFullYear();

  if (year < 1900 || year > currentYear) return null;

  return currentYear - year;
}

export async function uploadProfilePhoto(file) {
  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please login first.");

  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please select a valid image.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be smaller than 5 MB.");
  }

  const extension = file.name.split(".").pop().toLowerCase();
  const filePath = `${user.id}/avatar-${Date.now()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("profile-photos")
    .upload(filePath, file, {
      upsert: true,
      contentType: file.type
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage
    .from("profile-photos")
    .getPublicUrl(filePath);

  const profile = await updateMyProfile({
    displayName: (await getMyProfile()).display_name,
    birthYear: (await getMyProfile()).birth_year,
    bio: (await getMyProfile()).bio,
    avatarUrl: data.publicUrl
  });

  return profile;
}
