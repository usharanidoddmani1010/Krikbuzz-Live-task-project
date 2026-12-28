import { LogOut } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export function ProfilePage() {
  const { user, loading, logout, updateName } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) setName(user.name);
  }, [user]);

  if (loading) {
    return <div className="h-48 rounded-xl bg-[#11151B] border border-[#242B35] animate-pulse" />;
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto rounded-xl bg-[#11151B] border border-[#242B35] p-8 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-white">Your Profile</h1>
        <p className="text-sm text-[#8E98A8]">Sign in to view your prediction stats, accuracy, and account settings.</p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/login" className="px-5 py-2 rounded-lg bg-[#16A34A] text-sm font-semibold text-white">
            Sign In
          </Link>
          <Link to="/signup" className="px-5 py-2 rounded-lg border border-[#242B35] text-sm font-medium text-[#C9D1D9]">
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await updateName(name);
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold text-white">{user.name}</h1>
          <p className="text-xs text-[#8E98A8] mt-1">
            {user.email} · Role: <span className="capitalize text-[#C9D1D9]">{user.role}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#242B35] bg-[#11151B] hover:bg-[#1B222B] text-xs font-medium text-[#E2E8F0] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Points', value: String(user.points) },
          { label: 'Correct', value: String(user.correctPredictions) },
          { label: 'Predictions', value: String(user.totalPredictions) },
          { label: 'Accuracy', value: `${user.accuracy.toFixed(1)}%` },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl bg-[#11151B] border border-[#242B35] p-4">
            <div className="text-xs text-[#8E98A8]">{stat.label}</div>
            <div className="font-mono text-2xl font-bold tabular-nums text-white mt-1">{stat.value}</div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSave} className="rounded-xl bg-[#11151B] border border-[#242B35] p-6 space-y-4">
        <h2 className="text-sm font-semibold text-white">Account Settings</h2>
        <div>
          <label htmlFor="profile-name" className="block text-xs text-[#8E98A8] mb-1.5">
            Display Name
          </label>
          <input
            id="profile-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            className="w-full rounded-lg bg-[#0D1117] border border-[#242B35] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#22C55E]"
          />
        </div>
        {message && <p className="text-xs text-[#4ADE80]">{message}</p>}
        {error && <p className="text-xs text-[#F87171]">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
          <PWAInstallButton compact />
        </div>
      </form>
    </div>
  );
}
