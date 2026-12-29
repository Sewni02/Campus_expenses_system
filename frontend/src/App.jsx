import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Signup from './pages/Signup';
import WaitingApproval from './pages/WaitingApproval';
import ForgotPassword from './pages/ForgotPassword';
import ProtectedRoute from './components/ProtectedRoute';
import GlobalLoader from './components/GlobalLoader';

// The two dashboards are large, so they are downloaded only when somebody opens them.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminDashboard'));

function App() {
  return (
    <BrowserRouter>
      {/* Shows a progress bar / spinner while any API request is running */}
      <GlobalLoader />
      <Suspense fallback={<p style={{ textAlign: 'center', marginTop: '40vh' }}>Loading…</p>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* Anyone logged in and approved can see their dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Super admin only */}
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <SuperAdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Logged in but not yet approved lands here — no ProtectedRoute
            wrapper needed since this page IS the "please wait" state. */}
        <Route path="/waiting-approval" element={<WaitingApproval />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;