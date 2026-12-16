import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Snowflake,
} from 'lucide-react';
import { StickerCandyCane, StickerStar } from './FestiveStickers';

interface PasswordGateProps {
  onUnlock: () => void;
}

const CORRECT_PASSWORD = 'GVACharity2027';

interface SnowflakeParticle {
  x: number;
  y: number;
  radius: number;
  speedX: number;
  speedY: number;
  opacity: number;
  swing: number;
  swingSpeed: number;
  isStreak: boolean;
}

export const PasswordGate: React.FC<PasswordGateProps> = ({ onUnlock }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Auto-focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Blizzard / Snow Effect Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Generate 110 blizzard flakes + gust streaks for an atmospheric winter storm feel
    const particles: SnowflakeParticle[] = Array.from({ length: 110 }, (_, idx) => {
      const isStreak = idx % 5 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: isStreak ? Math.random() * 1.4 + 0.8 : Math.random() * 2.8 + 0.9,
        speedX: isStreak ? -(Math.random() * 4.5 + 3.0) : -(Math.random() * 2.4 + 1.0),
        speedY: isStreak ? Math.random() * 3.8 + 2.5 : Math.random() * 2.2 + 1.1,
        opacity: Math.random() * 0.72 + 0.24,
        swing: Math.random() * Math.PI * 2,
        swingSpeed: Math.random() * 0.04 + 0.015,
        isStreak,
      };
    });

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.swing += p.swingSpeed;
        p.x += p.speedX + Math.sin(p.swing) * 0.65;
        p.y += p.speedY;

        if (p.x < -20) p.x = width + 20;
        if (p.y > height + 20) {
          p.y = -20;
          p.x = Math.random() * (width + 120);
        }

        if (p.isStreak) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.speedX * 2.2, p.y + p.speedY * 2.2);
          ctx.strokeStyle = `rgba(224, 247, 250, ${p.opacity * 0.65})`;
          ctx.lineWidth = p.radius;
          ctx.lineCap = 'round';
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(248, 250, 252, ${p.opacity})`;
          ctx.shadowColor = 'rgba(92, 225, 230, 0.7)';
          ctx.shadowBlur = p.radius > 2 ? 9 : 4;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    if (password === CORRECT_PASSWORD) {
      sessionStorage.setItem('gva_charity_authenticated_2027', 'true');
      onUnlock();
    } else {
      setErrorMsg('លេខកូដសម្ងាត់មិនត្រឹមត្រូវទេ! សូមពិនិត្យម្ដងទៀត។');
      setIsSubmitting(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#070B16]/40 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="ប្រព័ន្ធការពារសុវត្ថិភាពដោយលេខកូដសម្ងាត់"
    >
      {/* Blizzard Canvas Layer */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      />

      {/* Frosted Atmospheric Aurora Spotlights */}
      <div
        className="pointer-events-none absolute top-1/4 left-1/4 h-72 w-72 rounded-full bg-[#5CE1E6]/22 blur-[100px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-1/4 bottom-1/4 h-72 w-72 rounded-full bg-[#4ADE80]/16 blur-[100px]"
        aria-hidden="true"
      />

      {/* Main Frosted Glassmorphism Password Card */}
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-[2.5rem] border-2 border-[#5CE1E6]/50 bg-[#0D1323]/88 p-6 shadow-2xl shadow-[#5CE1E6]/25 backdrop-blur-2xl sm:p-8">
        {/* Subtle Top Decorative Sparkles */}
        <div className="pointer-events-none absolute top-4 right-5 flex items-center gap-1.5 opacity-90">
          <StickerCandyCane className="float-gentle h-6 w-6" />
          <StickerStar className="twinkle-soft h-4 w-4" />
        </div>

        {/* Card Header */}
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border-2 border-[#5CE1E6]/45 bg-gradient-to-tr from-[#1B2744] via-[#162C52] to-[#0D1323] shadow-lg shadow-[#5CE1E6]/30">
            <Lock className="h-8 w-8 text-[#5CE1E6]" />
          </div>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#5CE1E6]/35 bg-[#1B2744]/80 px-3 py-1 text-xs font-semibold text-[#5CE1E6]">
            <Snowflake className="h-3.5 w-3.5 text-[#5CE1E6]" />
            <span>ថ្នាក់ទី ១២AB · បុណ្យណូអែល</span>
          </div>

          <h2 className="font-h1 mt-2 text-2xl font-bold tracking-wide text-[#F8FAFC] sm:text-3xl">
            ប្រព័ន្ធការពារសុវត្ថិភាព
          </h2>
          <p className="mt-1 text-xs text-[#F8FAFC]/80 sm:text-sm">
            សូមបញ្ចូលលេខកូដសម្ងាត់ដើម្បីចូលមើល និងកែសម្រួលទិន្នន័យស្តង់សប្បុរសធម៌
          </p>
        </div>

        {/* Password Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="access-password"
              className="block text-xs font-bold text-[#5CE1E6]"
            >
              លេខកូដសម្ងាត់ (Password)
            </label>
            <div className="relative mt-1.5 flex items-center">
              <span className="pointer-events-none absolute left-3.5 text-[#5CE1E6]/75">
                <KeyRound className="h-4 w-4" />
              </span>
              <input
                ref={inputRef}
                id="access-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="បញ្ចូលលេខកូដសម្ងាត់..."
                className={`font-mono-tabular w-full rounded-2xl border-2 bg-[#1B2744]/85 py-2.5 pr-11 pl-10 text-sm font-semibold text-[#F8FAFC] placeholder:text-[#F8FAFC]/35 transition-colors focus:outline-none ${
                  errorMsg
                    ? 'border-[#FF8FAB] focus:border-[#FF8FAB] focus:ring-1 focus:ring-[#FF8FAB]'
                    : 'border-[#5CE1E6]/40 focus:border-[#4ADE80] focus:ring-1 focus:ring-[#4ADE80]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'លាក់លេខកូដ' : 'បង្ហាញលេខកូដ'}
                className="absolute right-3.5 text-[#5CE1E6]/75 transition-colors hover:text-[#F8FAFC]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {errorMsg && (
              <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#FF8FAB]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !password.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#5CE1E6] bg-gradient-to-r from-[#5CE1E6] via-[#4ADE80] to-[#5CE1E6] py-3 text-sm font-bold text-[#0D1323] shadow-lg shadow-[#5CE1E6]/25 transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ShieldCheck className="h-4 w-4 stroke-[2.5]" />
            <span>ដោះសោចូលប្រើប្រាស់ (Unlock)</span>
          </button>
        </form>

        {/* Footer Note */}
        <div className="mt-6 border-t border-[#5CE1E6]/20 pt-4 text-center">
          <p className="text-[11px] text-[#5CE1E6]/85">
            🔒 ការពារដោយលេខកូដសម្ងាត់សម្រាប់សមាជិកថ្នាក់ទី ១២AB
          </p>
        </div>
      </div>
    </div>
  );
};
