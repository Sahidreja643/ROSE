
import { supabase } from "./supabase.js";

function makeAuthEmail(username) {
  return `${username.toLowerCase()}@rose.invalid`;
}

export async function createAccount({
  displayName,
  birthYear,
  password
}) {
  const name = String(displayName || "").trim();
  const year = Number(birthYear);
  const pin = String(password || "");

  if (!name || name.length > 40) {
    throw new Error("Please enter a valid display name.");
  }

  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear()) {
    throw new Error("Please enter a valid birth year.");
  }

  if (!/^\d{6}$/.test(pin)) {
    throw new Error("Password must contain exactly 6 digits.");
  }

  /*
    Temporary account registration method.
    A secure username allocation and PIN login service
    must be implemented server-side before public launch.
  */

  throw new Error(
    "Secure account registration is not configured yet. Complete the server-side authentication setup before creating accounts."
  );
}

export async function login(username, password) {
  const cleanUsername = String(username || "").trim();
  const pin = String(password || "");

  if (!/^Love_\d+$/i.test(cleanUsername)) {
    throw new Error("Please enter a valid ROSE username.");
  }

  if (!/^\d{6}$/.test(pin)) {
    throw new Error("Password must contain 6 digits.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: makeAuthEmail(cleanUsername),
    password: pin
  });

  if (error) throw new Error("Login failed. Check your username and password.");

  return data;
}

export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

export function listenAuthChanges(callback) {
  const { data } = supabase.auth.onAuthStateChange(
    (event, session) => callback(event, session)
  );

  return data.subscription;
}

export async function changePassword(newPassword) {
  const pin = String(newPassword || "");

  if (!/^\d{6}$/.test(pin)) {
    throw new Error("Password must contain exactly 6 digits.");
  }

  const { data, error } = await supabase.auth.updateUser({
    password: pin
  });

  if (error) throw error;
  return data;
}
