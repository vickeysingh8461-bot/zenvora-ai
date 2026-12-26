import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessagesSquare, Plus, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/kit";
import { ApiError, apiDelete, apiGet, apiStream } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { ChatMessage, ChatSession } from "@/lib/types";
import { cn } from "@/lib/utils";

const STARTERS = [
  "Company ke liye next 30 days ka action plan banao",
  "Which of our revenue streams has the best margin?",
  "Draft a Hinglish cold email for real-estate brokers",
  "Summarise the biggest risks in our current pipeline",
];

export default function Chat() {
  const queryClient = useQueryClient();
  const [activeSession, setActiveSession] = useState<string | undefined>(undefined);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [live, setLive] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);
  // The live session id is only known once the server sends its `meta` frame, and the
  // closure in `send()` still sees the old state — the ref keeps the refetch targeted.
  const sessionRef = useRef<string | undefined>(undefined);

  const sessions = useQuery({
    queryKey: ["chat", "sessions"],
    queryFn: () => apiGet<ChatSession[]>("/chat/sessions"),
    retry: false,
  });

  const messagesKey = ["chat", "messages", activeSession] as const;
  const messages = useQuery({
    queryKey: messagesKey,
    queryFn: () => apiGet<ChatMessage[]>(`/chat/sessions/${activeSession}/messages`),
    enabled: Boolean(activeSession),
    retry: false,
  });

  const deleteSession = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/chat/sessions/${id}`),
    onSuccess: () => {
      toast.success("Conversation deleted");
      void queryClient.invalidateQueries({ queryKey: ["chat", "sessions"] });
    },
    onError: () => toast.error("Could not delete the conversation"),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages.data, live, streaming]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || streaming) return;
    setInput("");
    setStreaming(true);
    setLive("");

    const optimistic: ChatMessage = {
      id: `local-${Date.now()}`,
      session_id: activeSession ?? "pending",
      role: "user",
      content: message,
      created_at: new Date().toISOString(),
    };
    if (activeSession) {
      queryClient.setQueryData<ChatMessage[]>(messagesKey, (old) => [...(old ?? []), optimistic]);
    } else {
      queryClient.setQueryData<ChatMessage[]>(["chat", "messages", undefined], [optimistic]);
    }

    try {
      await apiStream(
        "/chat/stream",
        { message, session_id: activeSession ?? null },
        {
          onMeta: (meta) => {
            sessionRef.current = meta.session_id;
            setActiveSession(meta.session_id);
          },
          onDelta: (delta) => setLive((prev) => prev + delta),
        },
      );
    } catch (error) {
      const detail =
        error instanceof ApiError && error.status === 401
          ? "Your Founder session expired — sign in again."
          : "The AI Assistant could not be reached. Please retry.";
      toast.error("Message failed", { description: detail });
      // Never leave the thread hanging: show the failure where the answer would have been.
      queryClient.setQueryData<ChatMessage[]>(["chat", "messages", sessionRef.current], (old) => [
        ...(old ?? []),
        {
          id: `local-a-${Date.now()}`,
          session_id: sessionRef.current ?? "pending",
          role: "assistant",
          content: detail,
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setStreaming(false);
      setLive("");
      void queryClient.invalidateQueries({ queryKey: ["chat", "sessions"] });
      void queryClient.invalidateQueries({ queryKey: ["chat", "messages", sessionRef.current] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    }
  };

  const thread = (messages.isError ? [] : messages.data ?? []).filter((m) => !m.id.startsWith("local-"));
  const localMessages = (messages.data ?? []).filter((m) => m.id.startsWith("local-"));
  const visibleThread = [...thread, ...localMessages];

  return (
    <div>
      <PageHeader
        eyebrow="AI assistant"
        title="Talk to the company"
        description="A multi-turn copilot that knows ZENVORA AI end to end — the 14 agents, 15 departments, products, pricing and roadmap. Ask in Hinglish or English; the answer streams back token by token."
      />

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Panel className="lg:max-h-[calc(100svh-220px)] lg:overflow-y-auto zen-scroll">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-heading text-sm font-bold text-slate-900">Conversations</h3>
            <Button
              size="xs"
              variant="outline"
              data-testid="chat-new-session-button"
              onClick={() => {
                sessionRef.current = undefined;
                setActiveSession(undefined);
                setInput("");
                setLive("");
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              New
            </Button>
          </div>

          {sessions.isPending ? (
            <p className="px-1 py-4 text-sm text-muted-foreground">Loading conversations…</p>
          ) : (sessions.data ?? []).length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
              No conversations yet. Your first message starts one.
            </p>
          ) : (
            <ul className="space-y-1.5" data-testid="chat-session-list">
              {(sessions.data ?? []).map((session) => (
                <li key={session.id}>
                  <div
                    className={cn(
                      "group flex items-start gap-2 rounded-lg border px-3 py-2.5 transition-colors duration-150",
                      activeSession === session.id ? "border-indigo-200 bg-indigo-50" : "border-transparent hover:border-border hover:bg-slate-50",
                    )}
                  >
                    <button
                      type="button"
                      data-testid={`chat-session-${session.id}`}
                      onClick={() => {
                        sessionRef.current = session.id;
                        setActiveSession(session.id);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-medium text-slate-900">{session.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {session.message_count} messages · {timeAgo(session.updated_at)}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete conversation"
                      data-testid={`chat-session-delete-${session.id}`}
                      onClick={() => {
                        deleteSession.mutate(session.id);
                        if (activeSession === session.id) setActiveSession(undefined);
                      }}
                      className="rounded p-1 text-slate-400 opacity-0 transition-opacity duration-150 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel padded={false} className="flex min-h-[560px] flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <MessagesSquare className="h-4 w-4 text-indigo-600" />
              <p className="font-heading text-sm font-bold text-slate-900">AI Assistant</p>
            </div>
            <StatusBadge value={streaming ? "in_progress" : "active"} />
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 zen-scroll" data-testid="chat-message-thread">
            {visibleThread.length === 0 && !streaming ? (
              <div>
                <EmptyState
                  title="Company knowledge is loaded"
                  description="Ask anything about the agents, departments, products, pricing or the roadmap."
                />
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {STARTERS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      data-testid="chat-starter-chip"
                      onClick={() => void send(starter)}
                      className="rounded-lg border border-border bg-slate-50 px-3 py-2.5 text-left text-xs font-medium text-slate-600 transition-colors duration-150 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {visibleThread.map((message) => (
              <div
                key={message.id}
                data-testid={`chat-message-${message.role}`}
                className={cn("flex gap-3", message.role === "user" ? "justify-end" : "justify-start")}
              >
                {message.role !== "user" ? (
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-900 font-mono text-[10px] font-bold text-sky-300">
                    AI
                  </span>
                ) : null}
                <div
                  className={cn(
                    "max-w-[78%] whitespace-pre-wrap rounded-xl px-4 py-2.5 text-sm leading-relaxed",
                    message.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "border border-border bg-slate-50 text-slate-800",
                  )}
                >
                  {message.content}
                </div>
                {message.role === "user" ? (
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-100 font-mono text-[10px] font-bold text-indigo-700">
                    VS
                  </span>
                ) : null}
              </div>
            ))}

            {streaming ? (
              <div className="flex gap-3" data-testid="chat-streaming-message">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-900 font-mono text-[10px] font-bold text-sky-300">
                  AI
                </span>
                <div className="max-w-[78%] whitespace-pre-wrap rounded-xl border border-border bg-slate-50 px-4 py-2.5 text-sm leading-relaxed text-slate-800">
                  {live}
                  <span className="ml-0.5 inline-block h-4 w-[7px] animate-blink bg-indigo-500 align-middle" />
                </div>
              </div>
            ) : null}

            <div ref={endRef} />
          </div>

          <div className="border-t border-border px-5 py-4">
            <div className="flex items-end gap-2">
              <Textarea
                data-testid="chat-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                rows={2}
                placeholder="Ask the company anything — Hinglish or English. Enter to send, Shift+Enter for a new line."
                className="min-h-[56px] resize-none"
              />
              <Button
                data-testid="chat-send-button"
                disabled={streaming || input.trim().length === 0}
                onClick={() => void send(input)}
                className="h-[56px] bg-indigo-600 px-5 hover:bg-indigo-700"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
