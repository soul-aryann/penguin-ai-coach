import { getAudioFileExtension } from "@/utils/audioRecording";

function getBaseUrl(): string {
  const configuredUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  const baseUrl = configuredUrl || (process.env.NODE_ENV === "development" ? "http://localhost:8080/api" : "");
  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL must be set for this deployment");
  }
  return baseUrl.replace(/\/+$/, "");
}

let csrfToken: string | null = null;
let csrfTokenRequest: Promise<string> | null = null;

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  if (!csrfTokenRequest) {
    csrfTokenRequest = fetch(`${getBaseUrl()}/auth/csrf`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not initialize request security");
        const data = (await response.json()) as { token: string };
        csrfToken = data.token;
        return data.token;
      })
      .finally(() => {
        csrfTokenRequest = null;
      });
  }
  return csrfTokenRequest;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  const method = (options.method || "GET").toUpperCase();
  
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (options.body instanceof FormData) {
    headers.delete("Content-Type");
  }

  let response: Response;
  try {
    const baseUrl = getBaseUrl();
    if (!["GET", "HEAD", "OPTIONS", "TRACE"].includes(method)) {
      headers.set("X-XSRF-TOKEN", await getCsrfToken());
    }

    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      credentials: "include",
      headers,
    });
  } catch (err: any) {
    if (err instanceof TypeError || err.message?.includes("Failed to fetch") || err.message?.includes("fetch")) {
      throw new Error("Network Error: Cannot connect to the API. Check the deployment's API URL and availability.");
    }
    throw err;
  }

  if (!response.ok) {
    console.warn("API Call Failed:", response.status, response.statusText);
    let rawText = "";
    try {
      rawText = await response.text();
      console.warn("Raw response text:", rawText);
    } catch (_) {}

    let errorMessage = "An error occurred";
    try {
      if (rawText) {
        const errorJson = JSON.parse(rawText);
        errorMessage = errorJson.error || errorJson.message || errorMessage;
      }
    } catch (_) {
      if (rawText) {
        errorMessage = rawText;
      }
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204 || response.headers.get("content-length") === "0") {
    return {} as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as T;
}

export interface GrammarCorrection {
  original: string;
  correction: string;
  explanation: string;
}

export interface Feedback {
  grammarCorrections: GrammarCorrection[];
  pronunciationScore: number;
  pronunciationFeedback: string;
  vocabularyTips: string;
}

export interface Message {
  id: string;
  role: "USER" | "ASSISTANT";
  transcript: string;
  createdAt: string;
  feedback: Feedback | null;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
}

export interface ConversationHistory {
  id: string;
  title: string;
  messages: Message[];
}

export const api = {
  async signup(email: string, password: string): Promise<{ userId: string; message: string }> {
    return request("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async login(email: string, password: string): Promise<{ email: string; expiresIn: number }> {
    return request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async getCurrentUser(): Promise<{ email: string }> {
    return request("/auth/me");
  },

  async logout(): Promise<void> {
    await request<void>("/auth/logout", { method: "POST" });
    csrfToken = null;
  },

  async getConversations(): Promise<Conversation[]> {
    return request("/conversations");
  },

  async createConversation(title: string): Promise<Conversation> {
    return request("/conversations", {
      method: "POST",
      body: JSON.stringify({ title }),
    });
  },

  async getConversationHistory(conversationId: string, signal?: AbortSignal): Promise<ConversationHistory> {
    return request(`/conversations/${conversationId}`, { signal });
  },
  async deleteConversation(id: string): Promise<void> {
    return request(`/conversations/${id}`, {
      method: "DELETE",
    });
  },
  async sendVoiceMessage(
    conversationId: string,
    audioBlob: Blob,
    signal?: AbortSignal
  ): Promise<ConversationHistory> {
    const formData = new FormData();
    const extension = getAudioFileExtension(audioBlob.type);
    formData.append("audio", audioBlob, `recording.${extension}`);
    return request(`/conversations/${conversationId}/messages`, {
      method: "POST",
      body: formData,
      signal,
    });
  }
};
export default api;
