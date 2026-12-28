import { Pause, Play, RefreshCw, RotateCcw, Square, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { AdminStatsDTO, ChatMessageDTO } from '../../shared/types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/api.ts';

export function AdminPage() {
  const { user, setupAdmin } = useAuth();
  const [stats, setStats] = useState<AdminStatsDTO | null>(null);
  const [chatMod, setChatMod] = useState<ChatMessageDTO[]>([]);
  const [canClaimAdmin, setCanClaimAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // First-run admin claim form state
  const [adminName, setAdminName] = useState('Administrator');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [claiming, setClaiming] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes] = await Promise.all([
        apiRequest<{ adminConfigured: boolean; canClaimFirstAdmin: boolean }>('/api/auth/admin-status'),
      ]);
      setCanClaimAdmin(statusRes.canClaimFirstAdmin);

      if (user?.role === 'admin') {
        const [statsRes, chatRes] = await Promise.all([
          apiRequest<AdminStatsDTO>('/api/admin/stats'),
          apiRequest<{ messages: ChatMessageDTO[] }>('/api/chat/demo?limit=50'),
        ]);
        setStats(statsRes);
        setChatMod(chatRes.messages);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, [user]);

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    setError(null);
    try {
      await setupAdmin(adminName, adminEmail, adminPassword);
      setActionMsg('Admin account initialized and signed in.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setClaiming(false);
    }
  };

  const controlMatch = async (matchId: string, action: 'start' | 'pause' | 'resume' | 'stop' | 'reset') => {
    setError(null);
    setActionMsg(null);
    try {
      await apiRequest(`/api/admin/matches/${encodeURIComponent(matchId)}/${action}`, { method: 'POST' });
      setActionMsg(`Match "${matchId}" ${action} completed.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} match.`);
    }
  };

  const deleteMessage = async (matchId: string, id: string) => {
    try {
      await apiRequest(`/api/chat/${encodeURIComponent(matchId)}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setChatMod((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete message.');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-xl bg-[#11151B] border border-[#242B35] animate-pulse" />;
  }

  // First-run inline admin setup when no ADMIN_PASSWORD env var is set and no admin exists yet
  if ((!user || user.role !== 'admin') && canClaimAdmin) {
    return (
      <div className="max-w-md mx-auto rounded-2xl bg-[#11151B] border border-[#242B35] p-6 sm:p-8 space-y-5">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">First-Run Admin Setup</h1>
          <p className="text-xs text-[#8E98A8] mt-1 leading-relaxed">
            No administrator account has been configured yet. Create the first admin credentials below — this setup form locks permanently once claimed or when <span className="font-mono text-[#C9D1D9]">ADMIN_EMAIL</span> / <span className="font-mono text-[#C9D1D9]">ADMIN_PASSWORD</span> are set.
          </p>
        </div>

        <form onSubmit={handleClaimAdmin} className="space-y-4">
          <div>
            <label htmlFor="adm-name" className="block text-xs text-[#8E98A8] mb-1">Admin Name</label>
            <input
              id="adm-name"
              type="text"
              required
              minLength={2}
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="w-full rounded-lg bg-[#0D1117] border border-[#242B35] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          <div>
            <label htmlFor="adm-email" className="block text-xs text-[#8E98A8] mb-1">Admin Email</label>
            <input
              id="adm-email"
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@yourdomain.com"
              className="w-full rounded-lg bg-[#0D1117] border border-[#242B35] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          <div>
            <label htmlFor="adm-pass" className="block text-xs text-[#8E98A8] mb-1">Password</label>
            <input
              id="adm-pass"
              type="password"
              required
              minLength={6}
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-lg bg-[#0D1117] border border-[#242B35] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
          {error && <p className="text-xs text-[#F87171]">{error}</p>}
          <button
            type="submit"
            disabled={claiming}
            className="w-full py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {claiming ? 'Creating Admin…' : 'Create Admin Account'}
          </button>
        </form>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto rounded-xl bg-[#11151B] border border-[#242B35] p-8 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-white">Admin Access Required</h1>
        <p className="text-sm text-[#8E98A8]">
          All admin permissions are verified server-side. Please sign in with an administrator account.
        </p>
        <Link to="/login" className="inline-block px-5 py-2 rounded-lg bg-[#16A34A] text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-xs text-[#8E98A8] mt-1">
            Control the live cricket simulator, moderate chat, and inspect server health.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#242B35] bg-[#11151B] hover:bg-[#161B22] text-xs font-medium text-white cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {actionMsg && (
        <div className="rounded-lg border border-[#16A34A]/50 bg-[#16A34A]/10 px-4 py-2 text-xs text-[#4ADE80]">
          {actionMsg}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-[#DC2626]/50 bg-[#DC2626]/10 px-4 py-2 text-xs text-[#F87171]">
          {error}
        </div>
      )}

      {stats && (
        <>
          {/* System Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Users', value: stats.usersCount },
              { label: 'Matches', value: stats.matchesCount },
              { label: 'Balls Saved', value: stats.ballsCount },
              { label: 'Predictions', value: stats.predictionsCount },
              { label: 'Sockets', value: stats.connectedSockets },
              { label: 'Uptime (s)', value: stats.uptimeSeconds },
            ].map((m) => (
              <div key={m.label} className="rounded-xl bg-[#11151B] border border-[#242B35] p-4">
                <div className="text-xs text-[#8E98A8]">{m.label}</div>
                <div className="font-mono text-2xl font-bold tabular-nums text-white mt-1">{m.value}</div>
              </div>
            ))}
          </div>

          {/* Backend Runtime Summary */}
          <div className="rounded-xl bg-[#11151B] border border-[#242B35] p-4 flex flex-wrap gap-x-8 gap-y-2 text-xs text-[#C9D1D9]">
            <span>Database: <strong className="font-mono text-white">{stats.storageMode}</strong></span>
            <span>Redis: <strong className="font-mono text-white">{stats.redisStatus}</strong></span>
            <span>Gemini AI: <strong className="font-mono text-white">{stats.geminiStatus}</strong></span>
            <span>Active Simulators: <strong className="font-mono text-white">{stats.activeSimulators.join(', ') || 'None'}</strong></span>
          </div>

          {/* Match Simulator Controls */}
          <section className="rounded-xl bg-[#11151B] border border-[#242B35] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#242B35]">
              <h2 className="text-sm font-semibold text-white">Matches &amp; Simulator Controls</h2>
            </div>
            <div className="divide-y divide-[#1B222B]">
              {stats.matches.map((m) => (
                <div key={m.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {m.title} <span className="font-mono text-xs text-[#8E98A8]">({m.id})</span>
                    </div>
                    <div className="text-xs text-[#8E98A8] font-mono tabular-nums mt-0.5">
                      {m.status.toUpperCase()} · {m.runs}/{m.wickets} ({m.overs}) · Simulator:{' '}
                      {m.simulatorActive ? 'Running' : 'Stopped'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void controlMatch(m.id, 'start')}
                      disabled={m.status === 'completed'}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-40 text-xs font-medium text-white cursor-pointer"
                    >
                      <Play className="w-3 h-3" /> Start
                    </button>
                    <button
                      type="button"
                      onClick={() => void controlMatch(m.id, 'pause')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#242B35] bg-[#161B22] hover:bg-[#1F2937] text-xs font-medium text-white cursor-pointer"
                    >
                      <Pause className="w-3 h-3" /> Pause
                    </button>
                    <button
                      type="button"
                      onClick={() => void controlMatch(m.id, 'resume')}
                      disabled={m.status === 'completed'}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#242B35] bg-[#161B22] hover:bg-[#1F2937] disabled:opacity-40 text-xs font-medium text-white cursor-pointer"
                    >
                      <Play className="w-3 h-3" /> Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => void controlMatch(m.id, 'stop')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#242B35] bg-[#161B22] hover:bg-[#1F2937] text-xs font-medium text-white cursor-pointer"
                    >
                      <Square className="w-3 h-3" /> Stop
                    </button>
                    {m.id === 'demo' && (
                      <button
                        type="button"
                        onClick={() => void controlMatch(m.id, 'reset')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DC2626]/40 text-xs font-medium text-[#F87171] hover:bg-[#DC2626]/10 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset Demo
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Users & Chat Moderation */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-xl bg-[#11151B] border border-[#242B35] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#242B35]">
                <h2 className="text-sm font-semibold text-white">Registered Users</h2>
              </div>
              <div className="overflow-x-auto max-h-[340px]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E2530] text-xs text-[#8E98A8]">
                      <th className="py-2.5 px-4">User</th>
                      <th className="py-2.5 px-4">Role</th>
                      <th className="py-2.5 px-4 text-right font-mono">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1B222B]">
                    {stats.users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 px-4">
                          <div className="text-xs font-medium text-white">{u.name}</div>
                          <div className="text-[11px] text-[#8E98A8]">{u.email}</div>
                        </td>
                        <td className="py-2.5 px-4 text-xs font-mono uppercase text-[#C9D1D9]">{u.role}</td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-white">{u.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-xl bg-[#11151B] border border-[#242B35] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#242B35]">
                <h2 className="text-sm font-semibold text-white">Demo Chat Moderation</h2>
              </div>
              <div className="divide-y divide-[#1B222B] max-h-[340px] overflow-y-auto">
                {chatMod.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#8E98A8]">No chat messages to moderate.</div>
                ) : (
                  chatMod.map((msg) => (
                    <div key={msg.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white">{msg.userName}</div>
                        <div className="text-xs text-[#8E98A8] truncate">{msg.message}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteMessage(msg.matchId, msg.id)}
                        aria-label="Delete message"
                        className="p-1.5 text-[#8E98A8] hover:text-[#EF4444] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
