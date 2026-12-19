
import { supabase } from "./supabase.js";

const AUTH_FUNCTION = "rose-auth";

function validatePin(pin) {
  return /^\d{6}$/.test(String(pin));
}

async function callAuthFunction(action, payload = {}) {
  const { data, error } = await supabase.functions.invoke(
    AUTH_FUNCTION,
    {
      body: {
        action,
        ...payload
      }
    }
  );

  if (error) {
    throw new Error(
      error.message || "Authentication request failed."
    );
  }

  if (!data || data.success === false) {
    throw new Error(
      data?.message || "Authentication failed."
    );
  }

  return data;
}

export async function createAccount({
  displayName,
  birthYear,
  pin
}) {
  const name = String(displayName || "").trim();
  const year = Number(birthYear);

  if (!name) {
    throw new Error("Please enter your name.");
  }

  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear()) {
    throw new Error("Please enter a valid birth year.");
  }

  if (!validatePin(pin)) {
    throw new Error("PIN must contain exactly 6 digits.");
  }

  const data = await callAuthFunction("register", {
    display_name: name,
    birth_year: year,
    pin: String(pin)
  });

  if (data.access_token && data.refresh_token) {
    const { error } = await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token
    });

    if (error) throw error;
  }

  return data;
}

export async function login({ username, pin }) {
  const cleanUsername = String(username || "").trim();

  if (!/^Love_[1-9]\d*$/.test(cleanUsername)) {
    throw new Error("Enter a valid ROSE username.");
  }

  if (!validatePin(pin)) {
    throw new Error("PIN must contain exactly 6 digits.");
  }

  const data = await callAuthFunction("login", {
    username: cleanUsername,
    pin: String(pin)
  });

  if (!data.access_token || !data.refresh_token) {
    throw new Error("The server did not return a valid session.");
  }

  const { data: sessionData, error } =
    await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token
    });

  if (error) throw error;

  return {
    ...data,
    session: sessionData.session
  };
}

export async function changePassword(newPin) {
  if (!validatePin(newPin)) {
    throw new Error("New PIN must contain exactly 6 digits.");
  }

  const { data: sessionData } =
    await supabase.auth.getSession();

  if (!sessionData.session) {
    throw new Error("Please log in first.");
  }

  return await callAuthFunction("change_pin", {
    new_pin: String(newPin)
  });
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  return true;
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;
  return data.user;
}

export async function listenAuthChanges(callback) {
  const { data } = supabase.auth.onAuthStateChange(
    (event, session) => {
      callback(event, session);
    }
  );

  return data.subscription;
}
