import { useMemo, useState } from 'react';
import type { CommentaryDTO } from '../../shared/types.ts';

interface CommentaryFeedProps {
  entries: CommentaryDTO[];
}

export function CommentaryFeed({ entries }: CommentaryFeedProps) {
  const [filter, setFilter] = useState<'all' | 'highlights' | 'wickets' | 'ai'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    if (filter === 'wickets') return entries.filter((e) => e.tag === 'wicket');
    if (filter === 'ai') return entries.filter((e) => e.tag === 'ai' || e.source === 'gemini');
    return entries.filter((e) => e.tag === 'wicket' || e.tag === 'boundary' || e.tag === 'innings' || e.tag === 'ai');
  }, [entries, filter]);

  return (
    <div className="rounded-xl bg-[#11151B] border border-[#242B35] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#242B35]">
        <h3 className="text-sm font-semibold text-[#F4F6F8]">Ball-by-Ball Commentary</h3>
        <div className="flex items-center gap-1 p-0.5 bg-[#090B0E] rounded-lg border border-[#1E2530]">
          {(['all', 'highlights', 'wickets', 'ai'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap cursor-pointer ${
                filter === tab ? 'bg-[#1B222B] text-white' : 'text-[#8E98A8] hover:text-[#F4F6F8]'
              }`}
            >
              {tab === 'ai' ? 'AI' : tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="px-4 py-10 text-center text-sm text-[#8E98A8]">
          No commentary entries match this filter yet.
        </div>
      ) : (
        <div className="divide-y divide-[#1B222B] max-h-[540px] overflow-y-auto">
          {filtered.map((item) => {
            const overColor =
              item.tag === 'wicket'
                ? 'text-[#EF4444]'
                : item.tag === 'boundary'
                ? 'text-[#22C55E]'
                : item.tag === 'ai'
                ? 'text-[#3B82F6]'
                : 'text-[#8E98A8]';
            return (
              <div key={item.eventId} className="flex items-start gap-3 px-4 py-3 hover:bg-[#161B22]/50 transition-colors animate-rise">
                <span className={`font-mono text-xs font-semibold tabular-nums min-w-[38px] pt-0.5 ${overColor}`}>
                  {item.displayOver}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[#E2E8F0] leading-relaxed">{item.text}</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-[#8E98A8]">
                    <span>Inn {item.inningsNumber}</span>
                    {item.tag !== 'ball' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{item.tag === 'ai' ? 'AI commentary' : item.tag}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
