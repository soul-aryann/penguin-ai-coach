import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import VoiceRecorder from "@/components/VoiceRecorder";

class MockMediaRecorder {
  static nextData = new Blob(["recorded audio"], { type: "audio/mp4" });

  static isTypeSupported(mimeType: string): boolean {
    return mimeType === "audio/mp4";
  }

  readonly mimeType: string;
  state: RecordingState = "inactive";
  ondataavailable: ((event: BlobEvent) => void) | null = null;
  onstop: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  constructor(_stream: MediaStream, options?: MediaRecorderOptions) {
    this.mimeType = options?.mimeType || "audio/mp4";
  }

  start(): void {
    this.state = "recording";
  }

  stop(): void {
    this.state = "inactive";
    this.ondataavailable?.({ data: MockMediaRecorder.nextData } as BlobEvent);
    this.onstop?.(new Event("stop"));
  }
}

class MockAudioContext {
  createAnalyser() {
    return { fftSize: 0, frequencyBinCount: 2, getByteFrequencyData: vi.fn() } as unknown as AnalyserNode;
  }

  createMediaStreamSource() {
    return { connect: vi.fn(), disconnect: vi.fn() } as unknown as MediaStreamAudioSourceNode;
  }

  close = vi.fn().mockResolvedValue(undefined);
}

describe("voice recorder handoff", () => {
  const track = { stop: vi.fn() };
  const getUserMedia = vi.fn();
  let originalMediaDevices: PropertyDescriptor | undefined;

  beforeEach(() => {
    MockMediaRecorder.nextData = new Blob(["recorded audio"], { type: "audio/mp4" });
    track.stop.mockClear();
    getUserMedia.mockResolvedValue({ getTracks: () => [track] } as unknown as MediaStream);
    originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    vi.stubGlobal("MediaRecorder", MockMediaRecorder);
    vi.stubGlobal("AudioContext", MockAudioContext);
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  });

  afterEach(() => {
    if (originalMediaDevices) {
      Object.defineProperty(navigator, "mediaDevices", originalMediaDevices);
    } else {
      Reflect.deleteProperty(navigator, "mediaDevices");
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("hands the completed recording to the upload callback with its actual MIME type", async () => {
    const onAudioReady = vi.fn();
    render(<VoiceRecorder onAudioReady={onAudioReady} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Penguin Voice Coach" }));
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop recording" })).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: "Stop recording" }));

    await waitFor(() => expect(onAudioReady).toHaveBeenCalledTimes(1));
    const recordedBlob = onAudioReady.mock.calls[0][0] as Blob;
    expect(recordedBlob.type).toBe("audio/mp4");
    expect(recordedBlob.size).toBeGreaterThan(0);
    expect(track.stop).toHaveBeenCalled();
  });

  it("shows an error and does not upload when the recording contains no audio", async () => {
    MockMediaRecorder.nextData = new Blob([], { type: "audio/mp4" });
    const onAudioReady = vi.fn();
    render(<VoiceRecorder onAudioReady={onAudioReady} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Penguin Voice Coach" }));
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop recording" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Stop recording" }));

    expect(await screen.findByText("No audio was captured. Please try recording again.")).toBeTruthy();
    expect(onAudioReady).not.toHaveBeenCalled();
  });
});
