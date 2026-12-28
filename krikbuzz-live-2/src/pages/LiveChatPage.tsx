import { Send, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useLiveMatch } from '../context/MatchContext.tsx';
import { apiRequest } from '../lib/api.ts';

export function LiveChatPage() {
  const { user } = useAuth();
  const { matchId, match, chatMessages, connectionState, appendChatMessage, removeChatMessage } = useLiveMatch();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !user) return;
    setSending(true);
    setError(null);
    try {
      const res = await apiRequest<{ message: any }>(`/api/chat/${encodeURIComponent(matchId)}`, {
        method: 'POST',
        body: JSON.stringify({ message: text.trim() }),
      });
      appendChatMessage(res.message);
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    try {
      await apiRequest(`/api/chat/${encodeURIComponent(matchId)}/${encodeURIComponent(messageId)}`, {
        method: 'DELETE',
      });
      removeChatMessage(messageId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation action failed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold text-white">Live Match Chat</h1>
          <p className="text-xs text-[#8E98A8] mt-1">
            {match ? `${match.title} · ${match.runs}/${match.wickets} (${match.overs})` : 'Match room'}
          </p>
        </div>
        <StatusIndicator state={connectionState} />
      </div>

      <div className="rounded-xl bg-[#11151B] border border-[#242B35] flex flex-col h-[560px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chatMessages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-[#8E98A8]">
              No messages yet in this match room. Start the discussion below.
            </div>
          ) : (
            chatMessages.map((msg) => (
              <div
                key={msg.eventId || msg.id}
                className="flex items-start justify-between gap-3 p-3 rounded-lg bg-[#0D1117] border border-[#1E2530]"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-white">{msg.userName}</span>
                    {msg.userRole === 'admin' && (
                      <span className="text-[#22C55E] font-mono text-[10px] uppercase">Admin</span>
                    )}
                    <span aria-hidden="true" className="text-[#4B5563]">·</span>
                    <span className="font-mono text-[#8E98A8] tabular-nums">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-sm text-[#E2E8F0] break-words">{msg.message}</p>
                </div>
                {user?.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(msg.id)}
                    aria-label="Remove message"
                    className="p-1.5 text-[#8E98A8] hover:text-[#EF4444] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        <div className="p-4 border-t border-[#242B35] bg-[#0D1117]">
          {error && <p className="mb-2 text-xs text-[#F87171]">{error}</p>}
          {user ? (
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={320}
                placeholder="Share your match reaction…"
                className="flex-1 rounded-lg bg-[#11151B] border border-[#242B35] px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#22C55E]"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-40 text-sm font-semibold text-white transition-colors shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3 text-xs text-[#8E98A8]">
              <span>Sign in to post messages in the live match chat.</span>
              <Link
                to="/login"
                className="px-3.5 py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold shrink-0"
              >
                Sign In
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
