
export const APP_CONFIG = {
  name: "ROSE",
  version: "1.0.0",
  defaultLanguage: "en",

  supabase: {
    url: "https://ycalnyqlzvdrrgrpdpyp.supabase.co",
    publishableKey: "YOUR_SUPABASE_PUBLISHABLE_KEY"
  },

  features: {
    chat: true,
    voiceMessages: true,
    photoSharing: true,
    videoSharing: true,
    videoStatus: true,
    friends: true
  },

  profile: {
    maxBioWords: 400,
    maxDisplayNameLength: 40
  }
};
