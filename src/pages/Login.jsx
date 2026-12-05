import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Bell, Eye, EyeOff, GraduationCap, Lock, Mail, Users, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner } from '../components/common/States.jsx';
import { getErrorMessage } from '../utils/helpers.js';

const schema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export default function Login() {
  const { login, isAuthenticated, initializing } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  if (!initializing && isAuthenticated) return <Navigate to="/" replace />;

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await login(values);
      const dest = location.state?.from?.pathname || '/';
      navigate(dest + (location.state?.from?.search || ''), { replace: true });
    } catch (e) {
      setServerError(getErrorMessage(e, 'Unable to sign in. Please check your credentials.'));
    }
  };

  return (
    <div className="grid min-h-screen bg-canvas-soft lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (desktop) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-white/5 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_0)] [background-size:24px_24px]" aria-hidden="true" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-gold ring-1 ring-white/15">
            <GraduationCap className="h-6 w-6" />
          </span>
          <div className="leading-tight">
            <p className="text-base font-bold tracking-tight">Student Admin</p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-gold/80">Management</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Run your institute <span className="text-gold">with clarity.</span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            One secure place to manage admissions, track fee collection and send timely reminders.
          </p>
          <ul className="mt-8 space-y-4">
            {[
              { icon: Users, text: 'Admissions and student records' },
              { icon: Wallet, text: 'Fee collection and pending balances' },
              { icon: Bell, text: 'Automatic fee reminders' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm font-medium text-slate-200">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-gold ring-1 ring-white/10">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-400">© {new Date().getFullYear()} Student Admin Management</p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-7 flex flex-col items-center text-center lg:hidden">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-gold shadow-card">
              <GraduationCap className="h-7 w-7" />
            </span>
            <h1 className="text-2xl font-bold text-ink">Student Admin Panel</h1>
            <p className="mt-1 text-sm text-ink-muted">Sign in to manage admissions, fees and reminders</p>
          </div>

          <div className="card p-6 shadow-pop sm:p-8">
            <h2 className="text-xl font-bold text-ink">Welcome back</h2>
            <p className="mb-6 mt-1 text-sm text-ink-muted">Sign in with your administrator credentials.</p>
          {serverError && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <label htmlFor="email" className="label">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="admin@example.com"
                  className={`input pl-9 ${errors.email ? 'input-error' : ''}`}
                  {...register('email')}
                />
              </div>
              {errors.email && <p className="field-error">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="label">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className={`input px-9 ${errors.password ? 'input-error' : ''}`}
                  {...register('password')}
                />
                <button
                  type="button"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="field-error">{errors.password.message}</p>}
            </div>

            <button type="submit" className="btn-primary h-11 w-full" disabled={isSubmitting}>
              {isSubmitting && <Spinner className="h-4 w-4" />}
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          </div>
          <p className="mt-6 text-center text-xs text-ink-muted">Authorised personnel only.</p>
        </div>
      </main>
    </div>
  );
}

