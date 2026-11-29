export const SUPPORTED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/wav",
  "audio/ogg",
  "audio/mp3",
  "audio/m4a",
  "audio/x-m4a",
  "audio/mp4",
] as const;

export function resolveRecordingMimeType(recorderMimeType: string, chunks: Blob[]): string {
  return recorderMimeType || chunks.find((chunk) => chunk.type)?.type || "";
}

export function getBaseAudioMimeType(mimeType: string): string {
  return mimeType.split(";")[0].trim().toLowerCase();
}

export function isSupportedAudioMimeType(mimeType: string): boolean {
  return SUPPORTED_AUDIO_MIME_TYPES.includes(
    getBaseAudioMimeType(mimeType) as (typeof SUPPORTED_AUDIO_MIME_TYPES)[number],
  );
}

export function getAudioFileExtension(mimeType: string): string {
  return getBaseAudioMimeType(mimeType).split("/")[1] || "audio";
}
