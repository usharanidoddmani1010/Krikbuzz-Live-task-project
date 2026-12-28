import { Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useLiveMatch } from '../context/MatchContext.tsx';
import { apiRequest } from '../lib/api.ts';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'gemini' | 'fallback';
  timestamp: string;
}

const SUGGESTIONS = [
  'What is the current score?',
  'Who is batting right now?',
  'What happened in the last over?',
  'What is the required run rate?',
  'Estimate the current match situation.',
  'Explain the T20 powerplay rule.',
];

export function AssistantPage() {
  const { matchId, match } = useLiveMatch();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);

  const ask = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setError(null);
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: trimmed, timestamp: new Date().toISOString() },
    ]);
    setQuestion('');
    setLoading(true);
    try {
      const res = await apiRequest<{ answer: string; source: 'gemini' | 'fallback' }>('/api/ai/ask', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed, matchId }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          source: res.source,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSummary = async () => {
    setError(null);
    setSummaryLoading(true);
    try {
      const res = await apiRequest<{ summary: string; source: 'gemini' | 'fallback' }>('/api/ai/summary', {
        method: 'POST',
        body: JSON.stringify({ matchId }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `sum_${Date.now()}`,
          role: 'assistant',
          text: res.summary,
          source: res.source,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate match summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(question);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold text-white">AI Cricket Assistant</h1>
          <p className="text-sm text-[#8E98A8] mt-1">
            Answers grounded strictly in live statistics for{' '}
            <span className="text-[#C9D1D9]">{match?.title || 'the demo match'}</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSummary()}
          disabled={summaryLoading}
          className="px-4 py-2 rounded-lg border border-[#242B35] bg-[#11151B] hover:bg-[#161B22] text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
        >
          {summaryLoading ? 'Generating…' : 'Generate Match Summary'}
        </button>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => void ask(s)}
            className="px-3 py-1.5 rounded-lg border border-[#242B35] bg-[#11151B] hover:bg-[#1B222B] text-xs text-[#C9D1D9] transition-colors cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-[#11151B] border border-[#242B35] flex flex-col min-h-[440px] max-h-[600px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
              <h2 className="text-base font-semibold text-white">Ask about the live match</h2>
              <p className="text-xs text-[#8E98A8] max-w-md">
                Query the current score, active batters, recent overs, required run rate, cricket rules, or request a match summary. Forecasts are clearly marked as estimates.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#16A34A] text-white'
                      : 'bg-[#0D1117] border border-[#242B35] text-[#E2E8F0]'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.text}</p>
                  {m.role === 'assistant' && m.source && (
                    <div className="mt-2 text-[11px] text-[#8E98A8]">
                      Source: {m.source === 'gemini' ? 'Gemini live analysis' : 'Grounded match statistics'}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="text-xs text-[#8E98A8]">Analyzing live scorecard…</div>
          )}
        </div>

        <div className="p-4 border-t border-[#242B35] bg-[#0D1117]">
          {error && <p className="mb-2 text-xs text-[#F87171]">{error}</p>}
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask e.g. Who is batting? What happened in the last over?"
              className="flex-1 rounded-lg bg-[#11151B] border border-[#242B35] px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#22C55E]"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-40 text-sm font-semibold text-white cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Ask</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
