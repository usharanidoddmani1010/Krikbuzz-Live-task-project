import type { ConnectionState } from '../../shared/types.ts';

interface StatusIndicatorProps {
  state: ConnectionState;
  savedAt?: string | null;
}

const STYLES: Record<ConnectionState, { text: string; color: string; dot: boolean }> = {
  LIVE: { text: 'LIVE', color: 'text-[#22C55E]', dot: true },
  CONNECTING: { text: 'CONNECTING', color: 'text-[#94A3B8]', dot: false },
  RECONNECTING: { text: 'RECONNECTING', color: 'text-[#F59E0B]', dot: false },
  OFFLINE: { text: 'OFFLINE', color: 'text-[#EF4444]', dot: false },
  PAUSED: { text: 'PAUSED', color: 'text-[#F59E0B]', dot: false },
  COMPLETED: { text: 'COMPLETED', color: 'text-[#94A3B8]', dot: false },
};

export function StatusIndicator({ state, savedAt }: StatusIndicatorProps) {
  const cfg = STYLES[state];
  const savedLabel =
    savedAt && (state === 'OFFLINE' || state === 'RECONNECTING')
      ? ` · Saved ${new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : '';

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 ${cfg.color}`}>
      {cfg.dot && <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-live-dot" aria-hidden="true" />}
      <span>{cfg.text}</span>
      {savedLabel && <span className="text-[#8E98A8] font-normal tracking-normal">{savedLabel}</span>}
    </span>
  );
}
