import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { useTracepointStore } from '../../store/useTracepointStore';

export function AnalystLoginGate() {
  const { login, authLoading, authError } = useTracepointStore();
  const [username, setUsername] = useState('sarah.lindqvist');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void login(username, password);
  };

  return (
    <div className="flex h-full min-h-[420px] items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md border border-[#26262B] bg-[#111114] p-6 font-mono"
      >
        <div className="flex items-center gap-2.5 border-b border-[#26262B] pb-3">
          <span className="flex h-7 w-7 items-center justify-center border border-[#FF4A0A]/50 bg-[#FF4A0A]/10 text-[#FF4A0A]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#E9E9EC]">
              SOC Analyst Authentication
            </h2>
            <p className="text-[10px] text-[#8E8E96]">
              Sign in to access TRACEPOINT investigation telemetry
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="analyst-username"
              className="block text-[10px] uppercase tracking-[0.05em] text-[#8E8E96]"
            >
              Username
            </label>
            <input
              id="analyst-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full border border-[#26262B] bg-[#08080A] px-3 py-2 text-xs text-[#E9E9EC] placeholder-[#52525B]"
            />
          </div>

          <div>
            <label
              htmlFor="analyst-password"
              className="block text-[10px] uppercase tracking-[0.05em] text-[#8E8E96]"
            >
              Password
            </label>
            <input
              id="analyst-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter analyst password"
              className="mt-1 w-full border border-[#26262B] bg-[#08080A] px-3 py-2 text-xs text-[#E9E9EC] placeholder-[#52525B]"
            />
          </div>

          {authError && (
            <div
              role="alert"
              className="border border-[#FF1F3D]/50 bg-[#FF1F3D]/10 px-3 py-2 text-[11px] text-[#FF1F3D]"
            >
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full border border-[#FF4A0A] bg-[#FF4A0A] px-4 py-2 text-xs font-semibold uppercase tracking-[0.05em] text-[#08080A] hover:bg-[#ff5f26] disabled:opacity-50"
          >
            {authLoading ? 'Authenticating...' : 'Sign In to Console'}
          </button>
        </div>

        <p className="mt-4 border-t border-[#26262B] pt-3 text-[10px] text-[#8E8E96]">
          Local dev accounts: <span className="text-[#E9E9EC]">sarah.lindqvist</span>,{' '}
          <span className="text-[#E9E9EC]">marcus.chen</span>,{' '}
          <span className="text-[#E9E9EC]">david.okafor</span> (password from <code className="text-[#E9E9EC]">.env</code>)
        </p>
      </form>
    </div>
  );
}
