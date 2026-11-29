import { describe, expect, it } from "vitest";
import {
  getAudioFileExtension,
  getBaseAudioMimeType,
  isSupportedAudioMimeType,
  resolveRecordingMimeType,
} from "@/utils/audioRecording";

describe("audio recording formats", () => {
  it("uses the recorder's actual MIME type when provided", () => {
    const chunks = [new Blob(["voice"], { type: "audio/webm" })];

    expect(resolveRecordingMimeType("audio/mp4", chunks)).toBe("audio/mp4");
  });

  it("falls back to the first typed chunk when the recorder type is empty", () => {
    const chunks = [new Blob([""], { type: "" }), new Blob(["voice"], { type: "audio/ogg;codecs=opus" })];

    expect(resolveRecordingMimeType("", chunks)).toBe("audio/ogg;codecs=opus");
  });

  it.each(["audio/webm", "audio/ogg;codecs=opus", "audio/mp4", "audio/x-m4a"])(
    "accepts supported browser format %s",
    (mimeType) => {
      expect(isSupportedAudioMimeType(mimeType)).toBe(true);
    },
  );

  it("rejects empty and non-audio recorder types", () => {
    expect(isSupportedAudioMimeType("")).toBe(false);
    expect(isSupportedAudioMimeType("video/webm")).toBe(false);
  });

  it("normalizes MIME parameters and creates a matching upload extension", () => {
    expect(getBaseAudioMimeType("Audio/MP4; codecs=mp4a.40.2")).toBe("audio/mp4");
    expect(getAudioFileExtension("audio/mp4;codecs=mp4a.40.2")).toBe("mp4");
  });
});
