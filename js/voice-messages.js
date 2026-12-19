
import { supabase } from "./supabase.js";

let recorder = null;
let audioChunks = [];
let recordingStream = null;

async function getLoggedInUser() {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error) throw error;
  if (!user) throw new Error("Please login first.");

  return user;
}

export async function startVoiceRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Voice recording is not supported in this browser.");
  }

  if (recorder?.state === "recording") {
    throw new Error("A recording is already in progress.");
  }

  recordingStream = await navigator.mediaDevices.getUserMedia({
    audio: true
  });

  audioChunks = [];

  recorder = new MediaRecorder(recordingStream);

  recorder.addEventListener("dataavailable", (event) => {
    if (event.data.size > 0) {
      audioChunks.push(event.data);
    }
  });

  recorder.start();

  return true;
}

export function stopVoiceRecording() {
  return new Promise((resolve, reject) => {
    if (!recorder || recorder.state !== "recording") {
      reject(new Error("No voice recording is active."));
      return;
    }

    recorder.addEventListener("stop", () => {
      const audioBlob = new Blob(audioChunks, {
        type: recorder.mimeType || "audio/webm"
      });

      recordingStream?.getTracks().forEach((track) => track.stop());
      recordingStream = null;
      recorder = null;

      resolve(audioBlob);
    }, { once: true });

    recorder.stop();
  });
}

export async function sendVoiceMessage(receiverId, audioBlob) {
  const user = await getLoggedInUser();

  if (!receiverId || receiverId === user.id) {
    throw new Error("Invalid receiver.");
  }

  if (!(audioBlob instanceof Blob) || audioBlob.size === 0) {
    throw new Error("Voice recording is empty.");
  }

  if (audioBlob.size > 10 * 1024 * 1024) {
    throw new Error("Voice message must be smaller than 10 MB.");
  }

  const extension = audioBlob.type.includes("ogg") ? "ogg" : "webm";
  const path = `${user.id}/voice-${crypto.randomUUID()}.${extension}`;

  const { data: uploaded, error: uploadError } = await supabase.storage
    .from("voice-messages")
    .upload(path, audioBlob, {
      contentType: audioBlob.type || "audio/webm",
      upsert: false
    });

  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_id: user.id,
      receiver_id: receiverId,
      message_type: "voice",
      content: "",
      media_url: uploaded.path
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function cancelVoiceRecording() {
  if (recorder?.state === "recording") {
    recorder.stop();
  }

  recordingStream?.getTracks().forEach((track) => track.stop());
  recordingStream = null;
  recorder = null;
  audioChunks = [];

  return true;
}

export async function getVoiceMessageUrl(path) {
  const { data, error } = await supabase.storage
    .from("voice-messages")
    .createSignedUrl(path, 60 * 60);

  if (error) throw error;
  return data.signedUrl;
}
