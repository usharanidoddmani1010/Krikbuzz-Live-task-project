import { useState } from 'react';
import type { TeamInfo } from '../../shared/types.ts';

interface TeamCrestProps {
  team: TeamInfo;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-11 h-11 text-xs',
  lg: 'w-14 h-14 text-sm',
};

export function TeamCrest({ team, size = 'md' }: TeamCrestProps) {
  const [imgError, setImgError] = useState(false);

  if (team.logoUrl && !imgError) {
    return (
      <div className={`${SIZE_MAP[size]} rounded-lg overflow-hidden bg-[#11151B] border border-[#242B35] shrink-0`}>
        <img
          src={team.logoUrl}
          alt={`${team.name} crest`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_MAP[size]} rounded-lg flex items-center justify-center font-display font-bold tracking-wider text-white border border-[#242B35] shrink-0`}
      style={{ backgroundColor: team.color }}
      aria-label={`${team.name} emblem`}
    >
      {team.shortName}
    </div>
  );
}
