"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { 
  MessageSquare, Plus, LogOut, MessageCircleCode, 
  GraduationCap, Award, RefreshCw, BookOpen, AlertCircle,
  Trash2
} from "lucide-react";
import auth from "@/utils/auth";
import api, { Conversation, Message } from "@/utils/api";
import VoiceRecorder from "@/components/VoiceRecorder";
import BlurText from "@/components/reactbits/BlurText";

export default function DashboardPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<Message[]>([]);
  const [activeTitle, setActiveTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newConversationTitle, setNewConversationTitle] = useState("");
  const [createConversationError, setCreateConversationError] = useState<string | null>(null);
  
  // SSE Streaming state placeholders
  const [isProcessing, setIsProcessing] = useState(false);
  const [streamedUserTranscript, setStreamedUserTranscript] = useState("");
  const [streamedAssistantResponse, setStreamedAssistantResponse] = useState("");
  const [streamedFeedback, setStreamedFeedback] = useState<any>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef<string | null>(null);
  const historyRequestRef = useRef<AbortController | null>(null);
  const audioRequestRef = useRef<AbortController | null>(null);
  const [mounted, setMounted] = useState(false);
  const [userEmail, setUserEmail] = useState("");

  const fetchConversations = async () => {
    try {
      const data = await api.getConversations();
      setConversations(data);
    } catch (err) {
      console.error("Failed to load conversations:", err);
    }
  };

  // 1. Auth check & mounting check
  useEffect(() => {
    setMounted(true);
    auth.clearLegacyCredentials();
    let active = true;
    api.getCurrentUser()
      .then((user) => {
        if (!active) return;
        setUserEmail(user.email);
        return fetchConversations();
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => { active = false; };
  }, [router]);

  useEffect(() => () => {
    historyRequestRef.current?.abort();
    audioRequestRef.current?.abort();
  }, []);

  // Scroll to bottom when history changes or streaming is active
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, streamedUserTranscript, streamedAssistantResponse, isProcessing]);

  const handleCreateConversation = () => {
    setNewConversationTitle("");
    setCreateConversationError(null);
    setShowCreateDialog(true);
  };

  const handleSelectConversation = async (id: string, title: string) => {
    selectedIdRef.current = id;
    historyRequestRef.current?.abort();
    audioRequestRef.current?.abort();
    audioRequestRef.current = null;
    setSelectedId(id);
    setActiveTitle(title);
    setHistory([]);
    setIsProcessing(false);
    setLoadingHistory(true);
    setStreamedUserTranscript("");
    setStreamedAssistantResponse("");
    setStreamedFeedback(null);
    const controller = new AbortController();
    historyRequestRef.current = controller;
    try {
      const data = await api.getConversationHistory(id, controller.signal);
      if (!controller.signal.aborted && selectedIdRef.current === id) {
        setHistory(data.messages);
      }
    } catch (err) {
      if (!controller.signal.aborted && selectedIdRef.current === id) {
        console.error("Failed to load history:", err);
      }
    } finally {
      if (historyRequestRef.current === controller) {
        historyRequestRef.current = null;
        if (selectedIdRef.current === id) setLoadingHistory(false);
      }
    }
  };

  const handleSubmitCreateConversation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = newConversationTitle.trim();
    if (!title) return;

    setLoading(true);
    setCreateConversationError(null);
    try {
      const newConv = await api.createConversation(title);
      await fetchConversations();
      setShowCreateDialog(false);
      handleSelectConversation(newConv.id, newConv.title);
    } catch (err) {
      setCreateConversationError(err instanceof Error ? err.message : "Failed to create conversation.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    if (!confirm("Are you sure you want to delete this conversation?")) {
      return;
    }

    try {
      await api.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (selectedIdRef.current === id) {
        selectedIdRef.current = null;
        historyRequestRef.current?.abort();
        audioRequestRef.current?.abort();
        historyRequestRef.current = null;
        audioRequestRef.current = null;
        setSelectedId(null);
        setActiveTitle("");
        setHistory([]);
        setLoadingHistory(false);
        setIsProcessing(false);
      }
    } catch (err: any) {
      alert("Failed to delete conversation: " + err.message);
    }
  };

  const handleAudioReady = async (audioBlob: Blob) => {
    const conversationId = selectedIdRef.current;
    if (!conversationId) return;

    audioRequestRef.current?.abort();
    const controller = new AbortController();
    audioRequestRef.current = controller;

    setIsProcessing(true);
    setAudioError(null);
    setStreamedUserTranscript("Processing audio...");
    setStreamedAssistantResponse("");
    setStreamedFeedback(null);

    try {
      const historyData = await api.sendVoiceMessage(conversationId, audioBlob, controller.signal);
      if (!controller.signal.aborted && selectedIdRef.current === conversationId) {
        setHistory(historyData.messages);
        setStreamedUserTranscript("");
        setStreamedAssistantResponse("");
        setStreamedFeedback(null);
      }
    } catch (err: any) {
      if (!controller.signal.aborted && selectedIdRef.current === conversationId) {
        setAudioError(err instanceof Error ? err.message : "Audio upload failed. Please try again.");
      }
    } finally {
      if (audioRequestRef.current === controller) {
        audioRequestRef.current = null;
        if (selectedIdRef.current === conversationId) setIsProcessing(false);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
      auth.clearLegacyCredentials();
      router.replace("/login");
    } catch (err: unknown) {
      alert("Failed to log out: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";
    if (score >= 70) return "text-amber-400 border-amber-500/30 bg-amber-500/10";
    return "text-rose-400 border-rose-500/30 bg-rose-500/10";
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#11140f] font-sans text-[#f1efe6]">
      {showCreateDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-conversation-title"
            className="glass-card w-full max-w-md rounded-2xl p-6"
          >
            <h2 id="create-conversation-title" className="text-lg font-semibold text-white">
              New Conversation
            </h2>
            <form onSubmit={handleSubmitCreateConversation} className="mt-5 space-y-4">
              <div>
                <label htmlFor="new-conversation-title" className="mb-1.5 block text-sm text-[#dedbce]">
                  Conversation title
                </label>
                <input
                  id="new-conversation-title"
                  autoFocus
                  maxLength={100}
                  required
                  value={newConversationTitle}
                  onChange={(event) => setNewConversationTitle(event.target.value)}
                  className="glass-input w-full rounded-lg px-3 py-2.5 text-sm outline-none"
                />
              </div>
              {createConversationError && (
                <p role="alert" className="text-sm text-rose-400">{createConversationError}</p>
              )}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateDialog(false)}
                  disabled={loading}
                  className="rounded-lg px-4 py-2 text-sm text-[#dedbce] hover:bg-white/5 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !newConversationTitle.trim()}
                  className="rounded-lg bg-[#87985b] px-4 py-2 text-sm font-medium text-white hover:bg-[#98a86b] disabled:opacity-50"
                >
                  {loading ? "Creating..." : "Create conversation"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {/* 1. Sidebar */}
      <aside className="glass z-10 flex w-80 shrink-0 flex-col border-r border-white/10">
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#87985b] shadow-[0_8px_24px_rgba(135,152,91,0.2)]">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <span className="font-bold tracking-tight text-white">English Coach</span>
          </div>
          <button 
            onClick={handleCreateConversation} 
            disabled={loading}
            className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-[#b5c28a] transition-colors hover:bg-white/[0.08]"
            title="New Conversation"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-2">
          <p className="eyebrow mb-3 px-2">Conversations</p>
          
          {conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-[#878b7e]">Your practice sessions will appear here.</p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className={`group w-full flex items-center justify-between rounded-lg text-sm transition-colors ${
                  selectedId === c.id 
                    ? "bg-[#a9b879]/10 text-[#cdd5ad] border border-[#a9b879]/25"
                    : "border border-transparent text-[#a4a79a] hover:bg-white/[0.04] hover:text-[#f1efe6]"
                }`}
              >
                <button
                  onClick={() => handleSelectConversation(c.id, c.title)}
                  className="flex-1 text-left px-3 py-3 flex items-center gap-3 min-w-0"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" />
                  <span className="truncate font-medium">{c.title}</span>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteConversation(c.id);
                  }}
                  className="mr-1 rounded p-2 text-[#85897c] opacity-0 transition-all hover:bg-white/5 hover:text-rose-400 group-hover:opacity-100 focus:opacity-100"
                  title="Delete Conversation"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* User Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-black/10 p-4">
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-[#878b7e]">Signed in</span>
            <span className="truncate text-sm font-medium text-[#dedbce]">{mounted ? userEmail : "..."}</span>
          </div>
          <button 
            onClick={handleLogout}
            className="rounded-lg p-2 text-[#a4a79a] transition-colors hover:bg-white/5 hover:text-rose-400"
            title="Log Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* 2. Main Chat Area */}
      <main className="relative z-10 flex min-w-0 flex-1 flex-col bg-black/[0.06]">
        {selectedId ? (
          <>
            {/* Active Header */}
            <header className="flex items-center justify-between border-b border-white/10 px-8 py-5">
              <div className="flex flex-col">
                <h2 className="text-base font-medium tracking-wide text-[#f1efe6]">{activeTitle}</h2>
                <span className="mt-1 text-xs text-[#a4a79a]">Voice practice</span>
              </div>
            </header>

            {/* Chat Body */}
            <div className="flex-1 overflow-y-auto px-8 py-8 space-y-6">
              {loadingHistory ? (
                <div className="flex h-full items-center justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <RefreshCw className="h-6 w-6 animate-spin text-[#a9b879]" />
                    <span className="text-xs text-[#878b7e]">Retrieving conversation...</span>
                  </div>
                </div>
              ) : (
                <>
                  {history.map((m) => (
                    <div 
                      key={m.id} 
                      className={`flex flex-col ${m.role === "USER" ? "items-end" : "items-start"}`}
                    >
                      {/* Message bubble */}
                      <div className={`max-w-2xl px-5 py-3.5 rounded-2xl text-sm leading-relaxed ${
                        m.role === "USER"
                          ? "rounded-br-md bg-[#dcd5c2] text-[#27291f] shadow-md shadow-black/10"
                          : "rounded-bl-md border border-white/10 bg-[#1b2019] text-[#e2e0d7]"
                      }`}>
                        {m.transcript}
                      </div>

                      {/* AI Feedback inline under user messages */}
                      {m.role === "USER" && m.feedback && (
                        <div className="mt-4 w-full max-w-2xl space-y-4 rounded-xl border border-white/10 bg-[#191d17] p-5">
                          {/* Score and Header */}
                          <div className="flex items-center justify-between border-b border-white/10 pb-3">
                            <div className="flex items-center gap-2">
                              <MessageCircleCode className="h-4 w-4 text-[#b5c28a]" />
                              <span className="text-xs font-semibold tracking-[0.14em] text-[#dedbce]">COACH NOTES</span>
                            </div>
                            <div className={`px-2.5 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${getScoreColor(m.feedback.pronunciationScore)}`}>
                              <Award className="h-3.5 w-3.5" />
                              <span>Pronunciation: {m.feedback.pronunciationScore}%</span>
                            </div>
                          </div>

                          {/* Grammar corrections */}
                          {m.feedback.grammarCorrections && m.feedback.grammarCorrections.length > 0 && (
                            <div className="space-y-3">
                                  <p className="eyebrow">Grammar</p>
                              {m.feedback.grammarCorrections.map((corr: any, i: number) => (
                                <div key={i} className="space-y-2 rounded-lg border border-white/[0.06] bg-black/10 p-3 text-xs">
                                  <div className="flex flex-wrap gap-2 items-center">
                                    <span className="text-rose-400 line-through">"{corr.original}"</span>
                                    <span className="text-[#878b7e] text-[10px]">➜</span>
                                    <span className="text-emerald-400 font-semibold">"{corr.correction}"</span>
                                  </div>
                                  <p className="text-[#a4a79a] leading-relaxed">{corr.explanation}</p>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Pronunciation feedback */}
                          {m.feedback.pronunciationFeedback && (
                            <div className="space-y-1">
                              <p className="eyebrow">Pronunciation</p>
                              <p className="rounded-lg border border-white/[0.06] bg-black/10 p-2.5 text-xs leading-relaxed text-[#dedbce]">
                                {m.feedback.pronunciationFeedback}
                              </p>
                            </div>
                          )}

                          {/* Vocabulary Tips */}
                          {m.feedback.vocabularyTips && (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <BookOpen className="h-3.5 w-3.5 text-[#b5c28a]" />
                                <p className="eyebrow">Vocabulary</p>
                              </div>
                              <p className="rounded-lg border border-white/[0.06] bg-black/10 p-2.5 text-xs leading-relaxed text-[#dedbce]">
                                {m.feedback.vocabularyTips}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Realtime Feedback Loading State */}
                  {isProcessing && (
                    <div className="space-y-4">
                      <div className="flex flex-col items-end">
                        <div className="max-w-2xl rounded-2xl rounded-br-md bg-[#dcd5c2]/80 px-5 py-3.5 text-sm leading-relaxed text-[#27291f] animate-pulse">
                          Processing your voice message...
                        </div>
                      </div>

                      <div className="flex flex-col items-start">
                        <div className="mt-2 w-full max-w-2xl space-y-4 rounded-xl border border-white/10 bg-[#191d17] p-5 animate-pulse">
                          <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-t-transparent border-[#a9b879]"></div>
                            <span className="text-xs font-semibold tracking-[0.14em] text-[#a4a79a]">COACHING IN PROGRESS</span>
                          </div>
                          <div className="space-y-2">
                            <div className="h-3 w-5/6 rounded bg-white/[0.07]"></div>
                            <div className="h-3 w-4/6 rounded bg-white/[0.07]"></div>
                            <div className="h-3 w-3/6 rounded bg-white/[0.07]"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Chat Footer / Recorder */}
            <footer className="border-t border-white/10 bg-black/[0.08] px-8 py-4">
              {audioError && (
                <p role="alert" className="mx-auto mb-3 max-w-2xl text-center text-sm text-rose-400">
                  Audio could not be processed: {audioError}
                </p>
              )}
              <VoiceRecorder 
                onAudioReady={handleAudioReady} 
                disabled={isProcessing} 
              />
            </footer>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <p className="eyebrow">Your speaking studio</p>
            <div role="heading" aria-level={1} className="mt-5 max-w-3xl">
              <BlurText
                text="Speak with clarity."
                className="serif-display"
                animateBy="words"
                direction="bottom"
                delay={100}
                distance={16}
                blur={6}
                stepDuration={0.55}
                trigger="load"
              />
            </div>
            <p className="mt-5 max-w-md text-sm leading-7 text-[#a4a79a]">
              Build confidence one conversation at a time. Speak naturally, then get thoughtful notes on grammar, vocabulary, and pronunciation.
            </p>
            <div className="mt-9 grid w-full max-w-lg grid-cols-2 gap-3 text-left">
              <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
                <p className="eyebrow">01 · Practice</p>
                <p className="mt-2 text-sm text-[#dedbce]">Find your rhythm speaking aloud.</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
                <p className="eyebrow">02 · Improve</p>
                <p className="mt-2 text-sm text-[#dedbce]">Turn each session into progress.</p>
              </div>
            </div>
            <button
              onClick={handleCreateConversation}
              className="mt-8 flex items-center gap-2 rounded-lg bg-[#b1bf82] px-5 py-3 text-sm font-semibold text-[#20231a] shadow-lg shadow-black/15 transition-colors hover:bg-[#c2ce97] active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              <span>New Conversation</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
