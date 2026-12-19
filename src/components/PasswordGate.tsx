import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';

interface PasswordGateProps {
  onUnlock: () => void;
}

const CORRECT_PASSWORD = 'GVA';

export const PasswordGate: React.FC<PasswordGateProps> = ({ onUnlock }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === CORRECT_PASSWORD) {
      sessionStorage.setItem('gva_pos_unlocked_v2', 'true');
      onUnlock();
    } else {
      setErrorMsg('Incorrect passcode. Please try again.');
      inputRef.current?.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C18]/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Team passcode lock"
    >
      <div className="w-full max-w-sm rounded-3xl border border-[#263B63] bg-[#13203A] p-6 shadow-2xl sm:p-7">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#38BDF8]/15 text-[#38BDF8]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-[#F1F5F9]">
            GVA Charity POS
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Enter the team passcode to unlock live stock & sales.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="pos-passcode"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Passcode
            </label>
            <div className="relative mt-1.5 flex items-center">
              <KeyRound className="pointer-events-none absolute left-3 h-4 w-4 text-[#94A3B8]" />
              <input
                ref={inputRef}
                id="pos-passcode"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Enter passcode..."
                autoComplete="current-password"
                className={`w-full rounded-xl border bg-[#0B1324] py-2.5 pr-10 pl-9 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:ring-2 ${
                  errorMsg
                    ? 'border-[#FB7185] focus:ring-[#FB7185]/25'
                    : 'border-[#263B63] focus:border-[#38BDF8] focus:ring-[#38BDF8]/25'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
                className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F1F5F9]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errorMsg && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#FB7185]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={!password.trim()}
            className="w-full rounded-xl bg-[#38BDF8] py-2.5 text-sm font-semibold text-[#0B1324] transition-colors hover:bg-[#7DD3FC] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Unlock POS
          </button>
        </form>
      </div>
    </div>
  );
};
