import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';

export default function Layout() {
  const { user, logout } = useAuth();
  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm ${isActive ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-4xl items-center justify-between p-4">
          <div className="flex items-center gap-4">
            <span className="font-bold text-emerald-400">⚡ EV Charging</span>
            <nav className="flex gap-1">
            <NavLink to="/" end className={link}>Stations</NavLink>
            <NavLink to="/vehicles" className={link}>Vehicles</NavLink>
            <NavLink to="/reservations" className={link}>Reservations</NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-400">{user?.fullName}</span>
            <button onClick={logout} className="rounded-lg bg-slate-800 px-3 py-1.5 hover:bg-slate-700">
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl p-4">
        <Outlet />
      </main>
    </div>
  );
}