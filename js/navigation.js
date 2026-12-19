
import {
  createAccount,
  login,
  logout,
  getCurrentUser,
  listenAuthChanges
} from "./auth.js";

import {
  getMyProfile,
  updateMyProfile,
  uploadProfilePhoto
} from "./profile.js";

import {
  searchUsers,
  sendFriendRequest
} from "./users.js";

import {
  sendMessage,
  getConversation,
  subscribeToMessages
} from "./chat.js";

import {
  sendMediaMessage,
  createVideoStatus,
  getActiveStatuses,
  getMediaUrl
} from "./media.js";

import {
  startVoiceRecording,
  stopVoiceRecording,
  sendVoiceMessage
} from "./voice-messages.js";

import { startRoseAnimations } from "./animations.js";

let currentChatUser = null;
let currentProfile = null;
let voiceRecording = false;
let stopMessageSubscription = null;

const $ = (selector) => document.querySelector(selector);

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach((screen) => {
    screen.classList.toggle("active", screen.id === screenId);
  });

  document.querySelectorAll(".bottom-nav button").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.page === screenId
    );
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function setLoggedInView(isLoggedIn) {
  $("#bottom-nav").hidden = !isLoggedIn;

  if (isLoggedIn) {
    showScreen("home-screen");
  } else {
    showScreen("welcome-screen");
  }
}

async function loadProfile() {
  currentProfile = await getMyProfile();

  $("#home-display-name").textContent =
    currentProfile.display_name || "Friend";

  $("#profile-display-name").textContent =
    currentProfile.display_name || "Your Name";

  $("#profile-username").textContent =
    "@" + (currentProfile.username || "");

  $("#profile-name").value =
    currentProfile.display_name || "";

  $("#profile-bio").value =
    currentProfile.bio || "";

  if (currentProfile.avatar_url) {
    $("#profile-avatar").innerHTML =
      `<img src="${escapeHTML(currentProfile.avatar_url)}" alt="Profile photo">`;
  } else {
    $("#profile-avatar").textContent = "🌹";
  }
}

async function openChat(user) {
  currentChatUser = user;

  $("#chat-user-name").textContent =
    user.display_name || user.username || "Chat";

  showScreen("chat-room-screen");
  await loadMessages();

  if (stopMessageSubscription) {
    stopMessageSubscription();
  }

  stopMessageSubscription = subscribeToMessages((message) => {
    if (
      currentChatUser &&
      message.sender_id === currentChatUser.id
    ) {
      appendMessage(message);
    }
  });
}

function appendMessage(message) {
  const list = $("#message-list");
  if (!list) return;

  const mine = currentProfile &&
    message.sender_id === currentProfile.id;

  const item = document.createElement("div");
  item.className = mine ? "message mine" : "message theirs";

  if (message.message_type === "text") {
    item.textContent = message.content || "";
  } else {
    item.textContent = `[${message.message_type} message]`;
  }

  list.appendChild(item);
  list.scrollTop = list.scrollHeight;
}

async function loadMessages() {
  if (!currentChatUser) return;

  const messages = await getConversation(currentChatUser.id);
  $("#message-list").innerHTML = "";

  messages.forEach(appendMessage);
}

async function handleRegister(event) {
  event.preventDefault();

  try {
    await createAccount({
      displayName: $("#register-name").value,
      birthYear: $("#register-year").value,
      password: $("#register-pin").value
    });

    showToast("Account registration is not configured yet.");
  } catch (error) {
    showToast(error.message);
  }
}

async function handleLogin(event) {
  event.preventDefault();

  try {
    await login(
      $("#login-username").value,
      $("#login-pin").value
    );

    await loadProfile();
    setLoggedInView(true);
    showToast("Welcome to ROSE!");
  } catch (error) {
    showToast(error.message);
  }
}

async function handleSearch(event) {
  event.preventDefault();

  try {
    const results = await searchUsers($("#user-search").value);
    const container = $("#search-results");
    container.innerHTML = "";

    if (!results.length) {
      container.textContent = "No users found.";
      return;
    }

    results.forEach((user) => {
      const card = document.createElement("div");
      card.className = "content-card";

      const name = document.createElement("h3");
      name.textContent = user.display_name || "ROSE User";

      const username = document.createElement("p");
      username.className = "muted";
      username.textContent = "@" + user.username;

      const addButton = document.createElement("button");
      addButton.className = "secondary-button";
      addButton.textContent = "Add Friend";

      addButton.addEventListener("click", async () => {
        try {
          await sendFriendRequest(user.id);
          showToast("Friend request sent.");
          addButton.disabled = true;
          addButton.textContent = "Request Sent";
        } catch (error) {
          showToast(error.message);
        }
      });

      const chatButton = document.createElement("button");
      chatButton.className = "primary-button";
      chatButton.textContent = "Message";
      chatButton.addEventListener("click", () => openChat(user));

      card.append(name, username, addButton, chatButton);
      container.appendChild(card);
    });
  } catch (error) {
    showToast(error.message);
  }
}

async function handleSendMessage(event) {
  event.preventDefault();

  if (!currentChatUser) {
    showToast("Select a user first.");
    return;
  }

  const input = $("#message-input");
  const text = input.value.trim();

  if (!text) return;

  try {
    const message = await sendMessage(currentChatUser.id, text);
    appendMessage(message);
    input.value = "";
  } catch (error) {
    showToast(error.message);
  }
}

async function handleProfileSave(event) {
  event.preventDefault();

  try {
    await updateMyProfile({
      displayName: $("#profile-name").value,
      birthYear: currentProfile?.birth_year,
      bio: $("#profile-bio").value
    });

    await loadProfile();
    showToast("Profile updated.");
  } catch (error) {
    showToast(error.message);
  }
}

async function handleAvatarChange(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    await uploadProfilePhoto(file);
    await loadProfile();
    showToast("Profile photo updated.");
  } catch (error) {
    showToast(error.message);
  }

  event.target.value = "";
}

async function handleMedia(file, type) {
  if (!currentChatUser || !file) {
    showToast("Open a chat and select a file first.");
    return;
  }

  try {
    const message = await sendMediaMessage(
      currentChatUser.id,
      file,
      type
    );

    appendMessage(message);
    showToast("Media message sent.");
  } catch (error) {
    showToast(error.message);
  }
}

async function handleStatusUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    await createVideoStatus(file);
    await loadStatuses();
    showToast("Video status uploaded.");
  } catch (error) {
    showToast(error.message);
  }

  event.target.value = "";
}

async function loadStatuses() {
  try {
    const statuses = await getActiveStatuses();
    const container = $("#status-list");
    container.innerHTML = "";

    if (!statuses.length) {
      container.textContent = "No active video statuses.";
      return;
    }

    for (const status of statuses) {
      const card = document.createElement("div");
      card.className = "content-card";

      const title = document.createElement("h3");
      title.textContent =
        status.profiles?.display_name || "ROSE User";

      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.style.width = "100%";

      try {
        video.src = await getMediaUrl(
          status.video_url,
          "status-videos"
        );
      } catch {
        video.poster = "";
      }

      const caption = document.createElement("p");
      caption.textContent = status.caption || "";

      card.append(title, video, caption);
      container.appendChild(card);
    }
  } catch (error) {
    showToast(error.message);
  }
}

function bindEvents() {
  $("#show-register").addEventListener("click", () => {
    showScreen("register-screen");
  });

  $("#show-login").addEventListener("click", () => {
    showScreen("login-screen");
  });

  document.querySelectorAll("[data-back]").forEach((button) => {
    button.addEventListener("click", () => {
      showScreen(button.dataset.back);
    });
  });

  document.querySelectorAll("[data-page]").forEach((button) => {
    button.addEventListener("click", () => {
      showScreen(button.dataset.page);

      if (button.dataset.page === "status-screen") {
        loadStatuses();
      }
    });
  });

  $("#register-form").addEventListener("submit", handleRegister);
  $("#login-form").addEventListener("submit", handleLogin);
  $("#search-form").addEventListener("submit", handleSearch);
  $("#message-form").addEventListener("submit", handleSendMessage);
  $("#profile-form").addEventListener("submit", handleProfileSave);

  $("#change-avatar-button").addEventListener("click", () => {
    $("#avatar-input").click();
  });

  $("#avatar-input").addEventListener("change", handleAvatarChange);

  $("#photo-button").addEventListener("click", () => {
    $("#photo-input").click();
  });

  $("#video-button").addEventListener("click", () => {
    $("#video-input").click();
  });

  $("#photo-input").addEventListener("change", (event) => {
    handleMedia(event.target.files?.[0], "image");
    event.target.value = "";
  });

  $("#video-input").addEventListener("change", (event) => {
    handleMedia(event.target.files?.[0], "video");
    event.target.value = "";
  });

  $("#add-status-button").addEventListener("click", () => {
    $("#status-input").click();
  });

  $("#status-input").addEventListener("change", handleStatusUpload);

  $("#voice-button").addEventListener("click", async () => {
    try {
      if (!voiceRecording) {
        await startVoiceRecording();
        voiceRecording = true;
        $("#voice-button").textContent = "⏹️ Stop & Send";
        showToast("Recording started.");
      } else {
        const audio = await stopVoiceRecording();
        voiceRecording = false;
        $("#voice-button").textContent = "🎙️ Voice";

        if (currentChatUser) {
          await sendVoiceMessage(currentChatUser.id, audio);
          showToast("Voice message sent.");
        } else {
          showToast("Select a chat before recording.");
        }
      }
    } catch (error) {
      voiceRecording = false;
      $("#voice-button").textContent = "🎙️ Voice";
      showToast(error.message);
    }
  });

  $("#emoji-button").addEventListener("click", () => {
    const input = $("#message-input");
    input.value += " 😊";
    input.focus();
  });

  $("#logout-button").addEventListener("click", async () => {
    try {
      if (stopMessageSubscription) {
        stopMessageSubscription();
        stopMessageSubscription = null;
      }

      await logout();
      currentProfile = null;
      currentChatUser = null;
      setLoggedInView(false);
      showToast("Logged out.");
    } catch (error) {
      showToast(error.message);
    }
  });

  $("#notification-button").addEventListener("click", () => {
    showToast("No new notifications.");
  });
}

async function initializeApp() {
  bindEvents();
  startRoseAnimations();

  try {
    const user = await getCurrentUser();

    if (user) {
      await loadProfile();
      setLoggedInView(true);
    } else {
      setLoggedInView(false);
    }
  } catch {
    setLoggedInView(false);
  }

  listenAuthChanges(async (_event, session) => {
    if (session?.user) {
      try {
        await loadProfile();
        setLoggedInView(true);
      } catch (error) {
        showToast(error.message);
      }
    } else {
      setLoggedInView(false);
    }
  });
}

initializeApp();
