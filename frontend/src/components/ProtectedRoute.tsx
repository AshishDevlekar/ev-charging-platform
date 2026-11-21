import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-context';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8 text-slate-400">Loading…</p>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}