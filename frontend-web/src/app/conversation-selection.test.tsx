import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/dashboard/page";

const mocks = vi.hoisted(() => ({
  api: {
    getCurrentUser: vi.fn(),
    getConversations: vi.fn(),
    getConversationHistory: vi.fn(),
    sendVoiceMessage: vi.fn(),
    logout: vi.fn(),
  },
  auth: { clearLegacyCredentials: vi.fn() },
  router: { push: vi.fn(), replace: vi.fn() },
}));

vi.mock("@/utils/api", () => ({ default: mocks.api }));
vi.mock("@/utils/auth", () => ({ default: mocks.auth }));
vi.mock("next/navigation", () => ({ useRouter: () => mocks.router }));
vi.mock("@/components/VoiceRecorder", () => ({
  default: () => null,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.api.getCurrentUser.mockResolvedValue({ email: "student@example.com" });
  mocks.api.getConversations.mockResolvedValue([
    { id: "conversation-a", title: "Conversation A", createdAt: "2025-01-01" },
    { id: "conversation-b", title: "Conversation B", createdAt: "2025-01-02" },
  ]);
});

describe("conversation selection", () => {
  it("does not display a late history response after another conversation is selected", async () => {
    const historyA = deferred<{ messages: Array<{ id: string; role: "USER"; transcript: string; createdAt: string; feedback: null }> }>();
    const historyB = deferred<{ messages: Array<{ id: string; role: "USER"; transcript: string; createdAt: string; feedback: null }> }>();
    mocks.api.getConversationHistory.mockImplementation((id: string) =>
      id === "conversation-a" ? historyA.promise : historyB.promise,
    );

    render(<DashboardPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Conversation A" }));
    await waitFor(() => expect(mocks.api.getConversationHistory).toHaveBeenCalledWith("conversation-a", expect.any(AbortSignal)));
    const signalA = mocks.api.getConversationHistory.mock.calls[0][1] as AbortSignal;

    fireEvent.click(screen.getByRole("button", { name: "Conversation B" }));
    await waitFor(() => expect(mocks.api.getConversationHistory).toHaveBeenCalledWith("conversation-b", expect.any(AbortSignal)));
    expect(signalA.aborted).toBe(true);

    historyB.resolve({
      messages: [{ id: "b-message", role: "USER", transcript: "Message from B", createdAt: "2025-01-02", feedback: null }],
    });
    expect(await screen.findByText("Message from B")).toBeTruthy();

    historyA.resolve({
      messages: [{ id: "a-message", role: "USER", transcript: "Stale message from A", createdAt: "2025-01-01", feedback: null }],
    });
    await waitFor(() => expect(screen.queryByText("Stale message from A")).toBeNull());
    expect(screen.getByText("Message from B")).toBeTruthy();
  });
});
