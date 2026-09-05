import { useEffect, useRef, useState } from "react";
import { useRecon } from "../context/ReconContext";
import { answerQuery, SUGGESTED_QUESTIONS } from "../services/chatbotService";

function ChatIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path
        d="M4 12c0-4.4 3.8-8 8.5-8s8.5 3.6 8.5 8-3.8 8-8.5 8c-1 0-1.96-.16-2.85-.46L5 21l1.3-4.02C4.83 15.55 4 13.87 4 12Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="8.5" cy="12" r="1" fill="currentColor" />
      <circle cx="12.5" cy="12" r="1" fill="currentColor" />
      <circle cx="16.5" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
      <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-1 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-brand-500 animate-typing-dot"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </div>
  );
}

export function Chatbot() {
  const { metrics, exceptions, records } = useRecon();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "bot",
      text: "Hi, I'm the ReconAI assistant. Ask me about the reconciliation data, or how anything in this app works.",
    },
  ]);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, thinking, open]);

  function send(text) {
    const q = text.trim();
    if (!q) return;
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setQuery("");
    setThinking(true);
    const delay = 320 + Math.random() * 280;
    setTimeout(() => {
      const answer = answerQuery(q, { metrics, exceptions, records });
      setMessages((prev) => [...prev, { role: "bot", text: answer }]);
      setThinking(false);
    }, delay);
  }

  return (
    <>
      {/* Floating launcher */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close ReconAI assistant" : "Open ReconAI assistant"}
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-glass-lg transition-transform hover:scale-105 active:scale-95 md:bottom-7 md:right-7"
      >
        {open ? <CloseIcon /> : <ChatIcon />}
        {!open && (
          <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 animate-pulse-soft rounded-full border-2 border-white bg-sage-500" />
        )}
      </button>

      {open && (
        <div className="fixed bottom-24 right-4 left-4 z-40 flex max-h-[70vh] flex-col overflow-hidden rounded-lg glass-panel-strong animate-pop-in sm:left-auto sm:right-7 sm:bottom-28 sm:w-[380px] md:bottom-28">
          <div className="flex items-center justify-between gap-3 border-b border-white/50 bg-gradient-to-r from-brand-600/90 to-brand-800/90 px-4 py-3 text-white backdrop-blur">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                <ChatIcon />
              </div>
              <div>
                <div className="text-sm font-semibold leading-tight">ReconAI Assistant</div>
                <div className="text-[11px] leading-tight text-white/70">Ask about the data or the app</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white">
              <CloseIcon />
            </button>
          </div>

          <div ref={scrollRef} className="scrollbar-thin flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"} animate-fade-in-up`}>
                <div
                  className={`max-w-[85%] rounded-lg px-3.5 py-2 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-gradient-to-br from-brand-500 to-brand-700 text-white"
                      : "border border-white/60 bg-white/80 text-ink-900"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="flex justify-start">
                <div className="rounded-lg border border-white/60 bg-white/80 px-2 py-1.5">
                  <TypingDots />
                </div>
              </div>
            )}

            {messages.length <= 1 && !thinking && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTED_QUESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-brand-200 bg-white/70 px-2.5 py-1 text-[11px] text-brand-700 hover:border-brand-400 hover:bg-white"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(query);
            }}
            className="flex items-center gap-2 border-t border-white/50 bg-white/40 px-3 py-3 backdrop-blur"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask ReconAI…"
              className="glass-input flex-1 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!query.trim()}
              className="glass-btn-primary px-3 py-2 text-sm font-medium"
              aria-label="Send"
            >
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                <path d="M3 10h13M10 3l7 7-7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </>
  );
}
