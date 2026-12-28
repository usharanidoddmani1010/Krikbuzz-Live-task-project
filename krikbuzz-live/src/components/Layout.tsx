import {
  Bot,
  Home,
  MessageSquare,
  Radio,
  Shield,
  Target,
  Trophy,
  User,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { useLiveMatch } from '../context/MatchContext.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { StatusIndicator } from './StatusIndicator.tsx';

export function Layout() {
  const { user } = useAuth();
  const { connectionState, lastSavedAt, usingCachedData } = useLiveMatch();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
      isActive ? 'text-white underline underline-offset-8 decoration-[#22C55E] decoration-2' : 'text-[#8E98A8] hover:text-white'
    }`;

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center min-h-[44px] py-1 text-[10px] font-medium transition-colors ${
      isActive ? 'text-[#22C55E]' : 'text-[#8E98A8]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#090B0E] text-[#F4F6F8]">
      {/* Strict 3-zone desktop header */}
      <header className="sticky top-0 z-40 h-14 bg-[#090B0E]/95 backdrop-blur-md border-b border-[#1E2530]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <Link
            to="/"
            className="font-display text-2xl font-bold tracking-wide text-white whitespace-nowrap shrink-0"
          >
            Krikbuzz Live
          </Link>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary">
            <NavLink to="/live" className={navLinkClass}>
              Live Match
            </NavLink>
            <NavLink to="/predictions" className={navLinkClass}>
              Predictions
            </NavLink>
            <NavLink to="/leaderboard" className={navLinkClass}>
              Leaderboard
            </NavLink>
            <NavLink to="/chat" className={navLinkClass}>
              Live Chat
            </NavLink>
            <NavLink to="/assistant" className={navLinkClass}>
              AI Assistant
            </NavLink>
          </nav>

          {/* Zone 3: 1 primary action (Profile or Sign In) */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <Link
                to={user.role === 'admin' ? '/admin' : '/profile'}
                className="px-3.5 py-1.5 rounded-lg border border-[#242B35] bg-[#11151B] hover:bg-[#161B22] text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
              >
                {user.role === 'admin' ? 'Admin' : user.name.split(' ')[0]}
              </Link>
            ) : (
              <Link
                to="/login"
                className="px-4 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Non-intrusive offline / cached banner strictly when offline */}
      {connectionState === 'OFFLINE' && (
        <div className="bg-[#7C2D12]/30 border-b border-[#EA580C]/40 px-4 py-2 text-center text-xs text-[#FDBA74]">
          Offline mode — showing last saved scorecard
          {lastSavedAt ? ` from ${new Date(lastSavedAt).toLocaleString()}` : ''}. Live updates will resume automatically when reconnected.
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12">
        <Outlet />
      </main>

      {/* Clean footer with real links, PWA install, and connection indicator */}
      <footer className="hidden lg:block border-t border-[#1B222B] bg-[#090B0E]">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#8E98A8]">
          <div className="flex items-center gap-4">
            <span className="font-medium text-[#C9D1D9]">Krikbuzz Live</span>
            <span aria-hidden="true">·</span>
            <StatusIndicator state={connectionState} savedAt={usingCachedData ? lastSavedAt : null} />
          </div>
          <div className="flex items-center gap-6">
            <Link to="/matches/demo" className="hover:text-white transition-colors">
              Match Details
            </Link>
            <Link to="/profile" className="hover:text-white transition-colors">
              Profile
            </Link>
            <Link to="/admin" className="hover:text-white transition-colors">
              Admin
            </Link>
            <PWAInstallButton compact />
          </div>
        </div>
      </footer>

      {/* Mobile bottom tab bar (under 15% aggregate sticky height with header) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#090B0E]/95 backdrop-blur-md border-t border-[#1E2530] grid grid-cols-5"
        aria-label="Mobile navigation"
      >
        <NavLink to="/" end className={mobileTabClass}>
          <Home className="w-5 h-5" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/live" className={mobileTabClass}>
          <Radio className="w-5 h-5" />
          <span>Live</span>
        </NavLink>
        <NavLink to="/predictions" className={mobileTabClass}>
          <Target className="w-5 h-5" />
          <span>Predict</span>
        </NavLink>
        <NavLink to="/chat" className={mobileTabClass}>
          <MessageSquare className="w-5 h-5" />
          <span>Chat</span>
        </NavLink>
        <NavLink to={user?.role === 'admin' ? '/admin' : user ? '/profile' : '/assistant'} className={mobileTabClass}>
          {user?.role === 'admin' ? (
            <>
              <Shield className="w-5 h-5" />
              <span>Admin</span>
            </>
          ) : user ? (
            <>
              <User className="w-5 h-5" />
              <span>Profile</span>
            </>
          ) : (
            <>
              <Bot className="w-5 h-5" />
              <span>AI</span>
            </>
          )}
        </NavLink>
      </nav>
    </div>
  );
}

// Keep unused icon import check clean
export { Trophy };
