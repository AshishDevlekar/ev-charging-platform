import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { CalendarCheck, Car, LogOut, MapPin, Menu, X, Zap } from 'lucide-react';
import { useAuth } from '../features/auth/auth-context';
import { cn } from '../lib/cn';
import ThemeToggle from './ThemeToggle';

const NAV = [
  { to: '/', label: 'Stations', icon: MapPin, end: true },
  { to: '/vehicles', label: 'Vehicles', icon: Car, end: false },
  { to: '/reservations', label: 'Reservations', icon: CalendarCheck, end: false },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const link = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-brand-soft text-brand-text' : 'text-muted hover:bg-surface-2 hover:text-fg',
    );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-8">
            <NavLink to="/" className="flex items-center gap-2 font-bold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-brand-fg">
                <Zap size={18} />
              </span>
              <span>VoltGo</span>
            </NavLink>
            <nav className="hidden gap-1 md:flex">
              {NAV.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={link}>
                  <Icon size={16} />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="hidden items-center gap-3 md:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-text">
                {user?.fullName.charAt(0).toUpperCase()}
              </span>
              <span className="text-sm text-muted">{user?.fullName}</span>
              <button
                onClick={logout}
                aria-label="Log out"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
              >
                <LogOut size={18} />
              </button>
            </div>
            <button
              onClick={() => setOpen((v) => !v)}
              aria-label="Menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 md:hidden"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {open && (
          <div className="border-t border-line px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {NAV.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={link} onClick={() => setOpen(false)}>
                  <Icon size={16} />
                  {label}
                </NavLink>
              ))}
              <button
                onClick={logout}
                className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-danger-text hover:bg-danger-soft"
              >
                <LogOut size={16} />
                Log out ({user?.fullName})
              </button>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        VoltGo · EV charging platform
      </footer>
    </div>
  );
}