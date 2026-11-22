import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { Activity, CalendarCheck, MapPin, ShieldCheck, Zap } from 'lucide-react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import ThemeToggle from '../../components/ThemeToggle';
import { cn } from '../../lib/cn';
import { useAuth } from './auth-context';

const FEATURES = [
  { icon: MapPin, text: 'Find chargers near you, filtered by connector' },
  { icon: CalendarCheck, text: 'Reserve a slot that nobody else can take' },
  { icon: Activity, text: 'Watch energy and cost live while you charge' },
  { icon: ShieldCheck, text: 'Secure sign-in with rotating sessions' },
];

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password, fullName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: 'login' | 'register') {
    setMode(next);
    setError(null);
  }

  const tab = (active: boolean) =>
    cn(
      'flex-1 rounded-md py-2 text-sm font-medium transition-colors',
      active ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
    );

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-emerald-600 to-emerald-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-xl font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
            <Zap size={20} />
          </span>
          VoltGo
        </div>
        <div>
          <h1 className="text-4xl font-bold leading-tight">Charge smarter.<br />Skip the queue.</h1>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-emerald-50">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                  <Icon size={16} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-emerald-100/70">Reservations, live charging and payments in one place.</p>
      </div>

      <div className="relative flex items-center justify-center p-6">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 text-xl font-bold lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-brand-fg">
              <Zap size={20} />
            </span>
            VoltGo
          </div>

          <h2 className="text-2xl font-bold">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {mode === 'login' ? 'Sign in to find and book a charger.' : 'It takes less than a minute.'}
          </p>

          <div className="mt-6 flex rounded-lg bg-surface-2 p-1">
            <button type="button" className={tab(mode === 'login')} onClick={() => switchMode('login')}>
              Sign in
            </button>
            <button type="button" className={tab(mode === 'register')} onClick={() => switchMode('register')}>
              Register
            </button>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <Input
                label="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                minLength={2}
                autoComplete="name"
              />
            )}
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="At least 8 characters"
            />

            {error && (
              <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-text">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" loading={busy} className="w-full">
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}