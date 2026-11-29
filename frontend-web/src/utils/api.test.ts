import { afterEach, describe, expect, it, vi } from "vitest";

describe("voice upload API request", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("posts the recording as multipart data with its MIME-matched filename", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: "csrf-test-token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "conversation-1", messages: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }));
    vi.stubGlobal("fetch", fetchMock);

    const { default: api } = await import("@/utils/api");
    const recording = new Blob(["test audio"], { type: "audio/mp4" });
    await api.sendVoiceMessage("conversation-1", recording, new AbortController().signal);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [uploadUrl, uploadOptions] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(uploadUrl).toBe("http://localhost:8080/api/conversations/conversation-1/messages");
    expect(uploadOptions.credentials).toBe("include");
    expect(new Headers(uploadOptions.headers).get("X-XSRF-TOKEN")).toBe("csrf-test-token");
    expect(uploadOptions.body).toBeInstanceOf(FormData);
    const uploadedFile = (uploadOptions.body as FormData).get("audio") as File;
    expect(uploadedFile.name).toBe("recording.mp4");
    expect(uploadedFile.type).toBe("audio/mp4");
    expect(uploadOptions.signal?.aborted).toBe(false);
  });
});
