
import {
  createAccount,
  login,
  signOut,
  getCurrentUser,
  listenAuthChanges,
  changePassword
} from "./auth.js";

import {
  getMyProfile,
  updateMyProfile,
  uploadProfilePhoto
} from "./profile.js";

import {
  searchUsers,
  getUserProfile,
  sendFriendRequest
} from "./users.js";

import {
  sendMessage,
  getConversation,
  subscribeToMessages,
  getRecentChats
} from "./chat.js";

import {
  uploadChatMedia,
  createVideoStatus,
  getActiveStatuses,
  getMediaUrl
} from "./media.js";

import {
  startVoiceRecording,
  stopVoiceRecording,
  cancelVoiceRecording
} from "./voice-messages.js";

import {
  startRoseAnimations,
  celebrateRegistration,
  animatePageTransition
} from "./animations.js";

let currentProfile = null;
let currentChatUser = null;
let messageSubscription = null;
let isRecording = false;

const $ = (id) => document.getElementById(id);

function toast(message) {
  const element = $("toast");
  if (!element) return;

  element.textContent = message;
  element.classList.add("show");

  setTimeout(() => {
    element.classList.remove("show");
  }, 3000);
}

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  const target = $(screenId);

  if (!target) {
    console.error("Screen not found:", screenId);
    return;
  }

  target.classList.add("active");
  animatePageTransition(target);

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function setLoggedInView() {
  $("bottom-nav").hidden = false;
  showScreen("home-screen");
}

function setLoggedOutView() {
  $("bottom-nav").hidden = true;
  currentProfile = null;
  currentChatUser = null;

  if (messageSubscription) {
    messageSubscription();
    messageSubscription = null;
  }

  showScreen("welcome-screen");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showProfileInformation(profile) {
  currentProfile = profile;

  $("home-display-name").textContent =
    profile.display_name || "Friend";

  $("profile-display-name").textContent =
    profile.display_name || "Your Name";

  $("profile-username").textContent =
    "@" + profile.username;

  $("profile-name").value =
    profile.display_name || "";

  $("profile-bio").value =
    profile.bio || "";

  const avatar = $("profile-avatar");

  if (profile.avatar_url) {
    avatar.innerHTML = `
      <img
        src="${escapeHTML(profile.avatar_url)}"
        alt="Profile photo"
        style="width:100%;height:100%;object-fit:cover;border-radius:50%"
      >
    `;
  } else {
    avatar.textContent = "🌹";
  }
}

async function refreshProfile() {
  const profile = await getMyProfile();
  showProfileInformation(profile);
}

function stopChatSubscription() {
  if (messageSubscription) {
    messageSubscription();
    messageSubscription = null;
  }
}

async function renderMessage(message) {
  const list = $("message-list");
  if (!list) return;

  const item = document.createElement("div");
  item.className = "message-item";

  const own = message.sender_id === currentProfile.id;

  item.classList.add(own ? "own-message" : "other-message");

  if (message.message_type === "text") {
    item.textContent = message.body || "";
  } else if (message.media_path) {
    try {
      let bucket;

      if (message.message_type === "voice") {
        bucket = "voice-messages";
      } else {
        bucket = "chat-media";
      }

      const url = await getMediaUrl(bucket, message.media_path);

      if (message.message_type === "image") {
        const image = document.createElement("img");
        image.src = url;
        image.alt = "Chat image";
        image.style.maxWidth = "220px";
        image.style.borderRadius = "12px";
        item.appendChild(image);
      }

      if (message.message_type === "video") {
        const video = document.createElement("video");
        video.src = url;
        video.controls = true;
        video.style.maxWidth = "220px";
        item.appendChild(video);
      }

      if (message.message_type === "voice") {
        const audio = document.createElement("audio");
        audio.src = url;
        audio.controls = true;
        item.appendChild(audio);
      }
    } catch (error) {
      item.textContent = "Media unavailable";
      console.error(error);
    }
  }

  const time = document.createElement("small");
  time.textContent = new Date(message.created_at).toLocaleTimeString();
  item.appendChild(time);

  list.appendChild(item);
  list.scrollTop = list.scrollHeight;
}

async function loadConversation() {
  if (!currentChatUser) return;

  stopChatSubscription();

  $("message-list").innerHTML = "";

  const messages = await getConversation(currentChatUser.id);

  for (const message of messages) {
    await renderMessage(message);
  }

  messageSubscription = subscribeToMessages(async message => {
    if (
      message.sender_id === currentChatUser?.id &&
      message.receiver_id === currentProfile?.id
    ) {
      await renderMessage(message);
    }
  });
}

async function openChat(user) {
  currentChatUser = user;

  $("chat-user-name").textContent =
    user.display_name || user.username;

  showScreen("chat-room-screen");

  try {
    await loadConversation();
  } catch (error) {
    console.error(error);
    toast("Could not load conversation.");
  }
}

async function loadChatList() {
  const container = $("chat-list");
  container.innerHTML = "Loading chats...";

  try {
    const chats = await getRecentChats();
    container.innerHTML = "";

    if (!chats.length) {
      container.textContent = "No conversations yet.";
      return;
    }

    for (const chat of chats) {
      const user = await getUserProfile(chat.userId);

      const button = document.createElement("button");
      button.className = "content-card";
      button.style.width = "100%";
      button.style.marginBottom = "10px";

      button.innerHTML = `
        <strong>${escapeHTML(user.display_name)}</strong>
        <p>@${escapeHTML(user.username)}</p>
        <small>${escapeHTML(
          chat.lastMessage.body ||
          chat.lastMessage.message_type + " message"
        )}</small>
      `;

      button.addEventListener("click", () => openChat(user));
      container.appendChild(button);
    }
  } catch (error) {
    console.error(error);
    container.textContent = "Could not load chats.";
  }
}

async function handleRegistration(event) {
  event.preventDefault();

  const displayName = $("register-name").value.trim();
  const birthYear = Number($("register-year").value);
  const pin = $("register-pin").value;
  const confirmPin = $("register-pin-confirm").value;

  if (pin !== confirmPin) {
    toast("Passwords do not match.");
    return;
  }

  const button = event.submitter;
  if (button) button.disabled = true;

  try {
    const result = await createAccount({
      displayName,
      birthYear,
      pin
    });

    celebrateRegistration();

    await refreshProfile();
    setLoggedInView();

    toast(
      result.username
        ? `Welcome! Your username is ${result.username}`
        : "Welcome to ROSE!"
    );
  } catch (error) {
    console.error(error);
    toast(error.message || "Registration failed.");
  } finally {
    if (button) button.disabled = false;
  }
}

async function handleLogin(event) {
  event.preventDefault();

  const username = $("login-username").value.trim();
  const pin = $("login-pin").value;

  const button = event.submitter;
  if (button) button.disabled = true;

  try {
    await login({ username, pin });

    await refreshProfile();
    setLoggedInView();

    toast("Welcome back to ROSE!");
  } catch (error) {
    console.error(error);
    toast(error.message || "Login failed.");
  } finally {
    if (button) button.disabled = false;
  }
}

async function handleSearch(event) {
  event.preventDefault();

  const query = $("user-search").value.trim();
  const container = $("search-results");

  container.textContent = "Searching...";

  try {
    const users = await searchUsers(query);
    container.innerHTML = "";

    if (!users.length) {
      container.textContent = "No users found.";
      return;
    }

    users.forEach(user => {
      const card = document.createElement("div");
      card.className = "content-card";

      card.innerHTML = `
        <strong>${escapeHTML(user.display_name)}</strong>
        <p>@${escapeHTML(user.username)}</p>
        <p>${escapeHTML(user.bio || "")}</p>
      `;

      const friendButton = document.createElement("button");
      friendButton.className = "secondary-button";
      friendButton.textContent = "Add Friend";

      friendButton.addEventListener("click", async () => {
        try {
          await sendFriendRequest(user.id);
          friendButton.disabled = true;
          friendButton.textContent = "Request Sent";
        } catch (error) {
          toast(error.message || "Request failed.");
        }
      });

      const chatButton = document.createElement("button");
      chatButton.className = "primary-button";
      chatButton.textContent = "Message";

      chatButton.addEventListener("click", () => openChat(user));

      card.append(friendButton, chatButton);
      container.appendChild(card);
    });
  } catch (error) {
    console.error(error);
    container.textContent = "Search failed.";
  }
}

async function handleProfileSave(event) {
  event.preventDefault();

  try {
    await updateMyProfile({
      displayName: $("profile-name").value,
      bio: $("profile-bio").value
    });

    await refreshProfile();
    toast("Profile updated!");
  } catch (error) {
    toast(error.message || "Profile update failed.");
  }
}

async function handleAvatarChange(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    await uploadProfilePhoto(file);
    await refreshProfile();
    toast("Profile photo updated!");
  } catch (error) {
    toast(error.message || "Photo upload failed.");
  }

  event.target.value = "";
}

async function handleMessageSend(event) {
  event.preventDefault();

  if (!currentChatUser) {
    toast("Select a chat first.");
    return;
  }

  const input = $("message-input");
  const body = input.value.trim();

  if (!body) return;

  try {
    const message = await sendMessage({
      receiverId: currentChatUser.id,
      body,
      messageType: "text"
    });

    input.value = "";
    await renderMessage(message);
  } catch (error) {
    toast(error.message || "Message could not be sent.");
  }
}

async function handleMediaUpload(file, expectedType) {
  if (!file || !currentChatUser) {
    toast("Select a chat and a file first.");
    return;
  }

  try {
    const uploaded = await uploadChatMedia(file);

    if (uploaded.type !== expectedType) {
      throw new Error("Incorrect file type.");
    }

    const message = await sendMessage({
      receiverId: currentChatUser.id,
      messageType: uploaded.type,
      mediaPath: uploaded.path
    });

    await renderMessage(message);
    toast("Media sent!");
  } catch (error) {
    toast(error.message || "Upload failed.");
  }
}

async function handleVoiceButton() {
  if (!currentChatUser) {
    toast("Open a chat first.");
    return;
  }

  const button = $("voice-button");

  try {
    if (!isRecording) {
      await startVoiceRecording();
      isRecording = true;
      button.textContent = "⏹️ Stop Recording";
      toast("Recording started.");
    } else {
      const message = await stopVoiceRecording(currentChatUser.id);
      isRecording = false;
      button.textContent = "🎙️ Voice";

      await renderMessage(message);
      toast("Voice message sent!");
    }
  } catch (error) {
    isRecording = false;
    button.textContent = "🎙️ Voice";
    toast(error.message || "Voice message failed.");
  }
}

async function loadStatuses() {
  const container = $("status-list");
  container.innerHTML = "Loading statuses...";

  try {
    const statuses = await getActiveStatuses();
    container.innerHTML = "";

    if (!statuses.length) {
      container.textContent = "No active statuses.";
      return;
    }

    for (const status of statuses) {
      const url = await getMediaUrl(
        "status-videos",
        status.video_path
      );

      const card = document.createElement("div");
      card.className = "content-card";

      const name = document.createElement("strong");
      name.textContent =
        status.profiles?.display_name || "ROSE User";

      const video = document.createElement("video");
      video.src = url;
      video.controls = true;
      video.style.width = "100%";

      const caption = document.createElement("p");
      caption.textContent = status.caption || "";

      card.append(name, video, caption);
      container.appendChild(card);
    }
  } catch (error) {
    console.error(error);
    container.textContent = "Could not load statuses.";
  }
}

async function handleStatusUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    await createVideoStatus(file);
    await loadStatuses();
    toast("Status uploaded!");
  } catch (error) {
    toast(error.message || "Status upload failed.");
  }

  event.target.value = "";
}

function bindEvents() {
  $("show-register").addEventListener("click", () => {
    showScreen("register-screen");
  });

  $("show-login").addEventListener("click", () => {
    showScreen("login-screen");
  });

  document.querySelectorAll("[data-back]").forEach(button => {
    button.addEventListener("click", () => {
      showScreen(button.dataset.back);
    });
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", async () => {
      const page = button.dataset.page;

      showScreen(page);

      if (page === "chats-screen") await loadChatList();
      if (page === "status-screen") await loadStatuses();
      if (page === "profile-screen") await refreshProfile();
    });
  });

  $("register-form").addEventListener("submit", handleRegistration);
  $("login-form").addEventListener("submit", handleLogin);
  $("search-form").addEventListener("submit", handleSearch);
  $("profile-form").addEventListener("submit", handleProfileSave);
  $("message-form").addEventListener("submit", handleMessageSend);

  $("change-avatar-button").addEventListener("click", () => {
    $("avatar-input").click();
  });

  $("avatar-input").addEventListener("change", handleAvatarChange);

  $("photo-button").addEventListener("click", () => {
    $("photo-input").click();
  });

  $("video-button").addEventListener("click", () => {
    $("video-input").click();
  });

  $("photo-input").addEventListener("change", event => {
    handleMediaUpload(event.target.files?.[0], "image");
    event.target.value = "";
  });

  $("video-input").addEventListener("change", event => {
    handleMediaUpload(event.target.files?.[0], "video");
    event.target.value = "";
  });

  $("voice-button").addEventListener("click", handleVoiceButton);

  $("emoji-button").addEventListener("click", () => {
    const input = $("message-input");
    input.value += " 😊";
    input.focus();
  });

  $("add-status-button").addEventListener("click", () => {
    $("status-input").click();
  });

  $("status-input").addEventListener("change", handleStatusUpload);

  $("logout-button").addEventListener("click", async () => {
    try {
      stopChatSubscription();

      if (isRecording) {
        cancelVoiceRecording();
        isRecording = false;
      }

      await signOut();
      setLoggedOutView();
      toast("Logged out.");
    } catch (error) {
      toast(error.message || "Logout failed.");
    }
  });

  $("change-password-button").addEventListener("click", async () => {
    const newPin = prompt("Enter your new six-digit PIN:");

    if (newPin === null) return;

    try {
      await changePassword(newPin);
      toast("PIN changed successfully.");
    } catch (error) {
      toast(error.message || "PIN change failed.");
    }
  });

  $("notification-button").addEventListener("click", () => {
    toast("Notifications are not configured yet.");
  });
}

async function initializeApp() {
  startRoseAnimations();
  bindEvents();

  try {
    const user = await getCurrentUser();

    if (user) {
      await refreshProfile();
      setLoggedInView();
    } else {
      setLoggedOutView();
    }
  } catch (error) {
    console.error("App initialization error:", error);
    setLoggedOutView();
  }

  listenAuthChanges(async (event, session) => {
    if (event === "SIGNED_OUT") {
      setLoggedOutView();
    }

    if (event === "SIGNED_IN" && session?.user) {
      try {
        await refreshProfile();
        setLoggedInView();
      } catch (error) {
        console.error(error);
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", initializeApp);
