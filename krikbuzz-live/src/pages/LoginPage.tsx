import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const u = await login(email, password);
      navigate(u.role === 'admin' ? '/admin' : '/live');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <div className="rounded-2xl bg-[#11151B] border border-[#242B35] p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="font-display text-4xl font-bold text-white">Sign In</h1>
          <p className="text-xs text-[#8E98A8] mt-1">
            Access predictions, live match chat, and your Krikbuzz Live rankings.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs text-[#8E98A8] mb-1.5">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg bg-[#0D1117] border border-[#242B35] px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#22C55E]"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs text-[#8E98A8] mb-1.5">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg bg-[#0D1117] border border-[#242B35] px-3.5 py-2.5 text-sm text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#22C55E]"
            />
          </div>

          {error && <p className="text-xs text-[#F87171]">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="text-xs text-center text-[#8E98A8]">
          New to Krikbuzz Live?{' '}
          <Link to="/signup" className="text-[#22C55E] hover:underline font-medium">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
