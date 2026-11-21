import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import AuthPage from './features/auth/AuthPage';
import StationsPage from './features/stations/StationsPage';
import StationDetailPage from './features/stations/StationDetailPage';
import VehiclesPage from './features/vehicles/VehiclesPage';
import ReservationsPage from './features/reservations/ReservationsPage';
import SessionPage from './features/charging/SessionPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<StationsPage />} />
          <Route path="stations/:id" element={<StationDetailPage />} />
          <Route path="vehicles" element={<VehiclesPage />} />
          <Route path="reservations" element={<ReservationsPage />} />
          <Route path="sessions/:id" element={<SessionPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}