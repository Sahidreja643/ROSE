
import { supabase } from "./supabase.js";
import APP_CONFIG from "./config.js";
import { sendMessage } from "./chat.js";

let recorder = null;
let audioChunks = [];
let recordingStream = null;

export async function startVoiceRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone recording is not supported.");
  }

  if (recorder?.state === "recording") {
    throw new Error("Recording is already running.");
  }

  recordingStream = await navigator.mediaDevices.getUserMedia({
    audio: true
  });

  audioChunks = [];

  const mimeType = MediaRecorder.isTypeSupported("audio/webm")
    ? "audio/webm"
    : "";

  recorder = new MediaRecorder(
    recordingStream,
    mimeType ? { mimeType } : {}
  );

  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      audioChunks.push(event.data);
    }
  };

  recorder.start();

  return true;
}

export async function stopVoiceRecording(receiverId) {
  if (!recorder || recorder.state !== "recording") {
    throw new Error("No active recording.");
  }

  const activeRecorder = recorder;

  const audioBlob = await new Promise((resolve, reject) => {
    activeRecorder.onstop = () => {
      resolve(
        new Blob(audioChunks, {
          type: activeRecorder.mimeType || "audio/webm"
        })
      );
    };

    activeRecorder.onerror = () => {
      reject(new Error("Recording failed."));
    };

    activeRecorder.stop();
  });

  recordingStream?.getTracks().forEach(track => track.stop());
  recordingStream = null;
  recorder = null;
  audioChunks = [];

  if (!audioBlob.size) {
    throw new Error("Voice recording is empty.");
  }

  if (audioBlob.size > 15 * 1024 * 1024) {
    throw new Error("Voice message is too large.");
  }

  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Please log in.");

  const userId = authData.user.id;
  const path = `${userId}/${crypto.randomUUID()}.webm`;

  const { error: uploadError } = await supabase.storage
    .from(APP_CONFIG.STORAGE_BUCKETS.VOICE_MESSAGES)
    .upload(path, audioBlob, {
      contentType: audioBlob.type,
      upsert: false
    });

  if (uploadError) throw uploadError;

  try {
    return await sendMessage({
      receiverId,
      messageType: "voice",
      mediaPath: path
    });
  } catch (error) {
    await supabase.storage
      .from(APP_CONFIG.STORAGE_BUCKETS.VOICE_MESSAGES)
      .remove([path]);

    throw error;
  }
}

export function cancelVoiceRecording() {
  if (recorder && recorder.state === "recording") {
    recorder.stop();
  }

  recordingStream?.getTracks().forEach(track => track.stop());

  recordingStream = null;
  recorder = null;
  audioChunks = [];

  return true;
}
