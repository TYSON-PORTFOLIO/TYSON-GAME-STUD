import React, { useState } from 'react';
import { Bot, Send, X, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

export function AiAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'Hi! I am the DEVELOP WITH AMAN Business Assistant. Ask me about our live digital products, services, UPI verification, policies, or contact channels.',
    },
  ]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    try {
      const res = await apiRequest<{ reply: string }>('/api/public/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: q }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach assistant right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-pill-gradient flex items-center gap-2 px-4 py-2.5 text-xs font-semibold shadow-xl shadow-[#3663D8]/30"
        >
          <Bot className="w-4 h-4" />
          <span className="hidden sm:inline">AI Business Assistant</span>
          <span className="sm:hidden">AI Help</span>
        </button>
      ) : (
        <div className="w-[320px] sm:w-[380px] rounded-[10px] border border-white/15 bg-black/95 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col max-h-[460px]">
          <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" />
              <div>
                <div className="text-xs font-bold text-white">DEVELOP WITH AMAN AI</div>
                <div className="text-[10px] text-emerald-400">Grounded in Live Catalog & Policies</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white"
              aria-label="Close AI assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl whitespace-pre-line leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-sky-500/20 border border-sky-500/30 text-sky-100 ml-8'
                    : 'bg-slate-900 border border-slate-800 text-slate-200 mr-6'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && <div className="text-slate-400 text-[11px] px-2">Checking live catalog...</div>}
          </div>

          <form onSubmit={sendMessage} className="p-2.5 border-t border-slate-800 flex gap-2 bg-slate-900/50">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about prices, UPI, plugins..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="p-2 rounded-xl bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
