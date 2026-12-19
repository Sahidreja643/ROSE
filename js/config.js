
export const APP_CONFIG = {
  NAME: "ROSE",
  VERSION: "2.0.0",

  SUPABASE_URL: "https://ycalnyqlzvdrrgrpdpyp.supabase.co",

  SUPABASE_PUBLISHABLE_KEY:
    "Sb_publishable_p6wgpen4bVYyykoL73kdow_3FBGyZ6n",

  DEFAULT_LANGUAGE: "bn",

  LANGUAGES: ["bn", "en", "hi"],

  USERNAME_PREFIX: "Love_",

  PIN_LENGTH: 6,

  MAX_BIO_WORDS: 400,

  STATUS_DURATION_HOURS: 24,

  STORAGE_BUCKETS: {
    PROFILE_PHOTOS: "profile-photos",
    CHAT_MEDIA: "chat-media",
    VOICE_MESSAGES: "voice-messages",
    STATUS_VIDEOS: "status-videos"
  },

  FEATURES: {
    ACCOUNT: true,
    LOGIN: true,
    PROFILE: true,
    USER_SEARCH: true,
    FRIEND_REQUESTS: true,
    TEXT_CHAT: true,
    IMAGE_MESSAGES: true,
    VIDEO_MESSAGES: true,
    VOICE_MESSAGES: true,
    VIDEO_STATUS: true,
    NOTIFICATIONS: true
  }
};

export default APP_CONFIG;
