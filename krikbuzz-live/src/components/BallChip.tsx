interface BallChipProps {
  label: string;
}

export function BallChip({ label }: BallChipProps) {
  const upper = label.toUpperCase();
  let cls = 'bg-[#161B22] text-[#C9D1D9] border-[#242B35]';

  if (upper === 'W') {
    cls = 'bg-[#DC2626] text-white border-[#EF4444]';
  } else if (upper === '6') {
    cls = 'bg-[#2563EB] text-white border-[#3B82F6]';
  } else if (upper === '4') {
    cls = 'bg-[#16A34A] text-white border-[#22C55E]';
  } else if (upper === 'WD' || upper === 'NB') {
    cls = 'bg-[#B45309]/25 text-[#F59E0B] border-[#D97706]/50';
  } else if (upper === '0') {
    cls = 'bg-[#11151B] text-[#6B7280] border-[#1E2530]';
  }

  return (
    <span
      className={`inline-flex items-center justify-center min-w-[30px] h-[30px] px-1.5 rounded-md border font-mono text-xs font-semibold tabular-nums shrink-0 ${cls}`}
    >
      {label}
    </span>
  );
}
