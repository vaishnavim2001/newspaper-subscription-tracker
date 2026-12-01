import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import Login from "./pages/Login";
import AdminRegistrations from "./pages/AdminRegistrations";
import AdminOverview from "./pages/AdminOverview";
import AdminResidents from "./pages/AdminResidents";
import AdminApartments from "./pages/AdminApartments";
import AdminPublications from "./pages/AdminPublications";
import AdminSubscriptions from "./pages/AdminSubscriptions";
import { VendorOverview, VendorPublications, VendorAnalytics, VendorAccount } from "./pages/VendorPages";
import { ResidentOverview, ResidentSubscriptions, ResidentPublications, ResidentApartment, ResidentBilling, ResidentAccount } from "./pages/ResidentPages";
import DashboardLayout from "./layouts/DashboardLayout";
import { useAuth } from "./context/useAuth.js";

function ProtectedRoute({ children, role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/unauthorized" replace />;
  return children;
}

function Unauthorized() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <main className="status-page"><div className="status-card"><p className="status-code">403</p><h1>Access denied</h1><p>You do not have permission to view this page.</p><button className="button button-primary" onClick={() => navigate(user?.role === "admin" ? "/admin" : user?.role === "vendor" ? "/vendor" : user ? "/resident" : "/login")}>{user ? "Return to dashboard" : "Go to login"}</button></div></main>
  );
}

function NotFound() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <main className="status-page"><div className="status-card"><p className="status-code">404</p><h1>Page not found</h1><p>The page you requested does not exist.</p><button className="button button-primary" onClick={() => navigate(user?.role === "admin" ? "/admin" : user?.role === "vendor" ? "/vendor" : user ? "/resident" : "/login")}>{user ? "Return to dashboard" : "Go to login"}</button></div></main>
  );
}

function AppRoutes() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <main className="session-loading"><span className="spinner" /><p>Restoring your session...</p></main>;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={user.role === "admin" ? "/admin" : user.role === "vendor" ? "/vendor" : "/resident"} replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to={user.role === "admin" ? "/admin" : user.role === "vendor" ? "/vendor" : "/resident"} replace /> : <Login initialMode="register" />} />
      <Route path="/" element={user ? <Navigate to={user.role === "admin" ? "/admin" : user.role === "vendor" ? "/vendor" : "/resident"} replace /> : <Navigate to="/login" replace />} />

      <Route path="/admin" element={<ProtectedRoute role="admin"><DashboardLayout role="admin"><AdminOverview /></DashboardLayout></ProtectedRoute>} />
      <Route path="/admin/residents" element={<ProtectedRoute role="admin"><DashboardLayout role="admin"><AdminResidents /></DashboardLayout></ProtectedRoute>} />
      <Route path="/admin/apartments" element={<ProtectedRoute role="admin"><DashboardLayout role="admin"><AdminApartments /></DashboardLayout></ProtectedRoute>} />
      <Route path="/admin/publications" element={<ProtectedRoute role="admin"><DashboardLayout role="admin"><AdminPublications /></DashboardLayout></ProtectedRoute>} />
      <Route path="/admin/registrations" element={<ProtectedRoute role="admin"><DashboardLayout role="admin"><AdminRegistrations /></DashboardLayout></ProtectedRoute>} />
      <Route path="/admin/subscriptions" element={<ProtectedRoute role="admin"><DashboardLayout role="admin"><AdminSubscriptions /></DashboardLayout></ProtectedRoute>} />

      <Route path="/resident" element={<ProtectedRoute role="resident"><DashboardLayout role="resident"><ResidentOverview /></DashboardLayout></ProtectedRoute>} />
      <Route path="/resident/subscriptions" element={<ProtectedRoute role="resident"><DashboardLayout role="resident"><ResidentSubscriptions /></DashboardLayout></ProtectedRoute>} />
      <Route path="/resident/publications" element={<ProtectedRoute role="resident"><DashboardLayout role="resident"><ResidentPublications /></DashboardLayout></ProtectedRoute>} />
      <Route path="/resident/apartment" element={<ProtectedRoute role="resident"><DashboardLayout role="resident"><ResidentApartment /></DashboardLayout></ProtectedRoute>} />
      <Route path="/resident/billing" element={<ProtectedRoute role="resident"><DashboardLayout role="resident"><ResidentBilling /></DashboardLayout></ProtectedRoute>} />
      <Route path="/resident/account" element={<ProtectedRoute role="resident"><DashboardLayout role="resident"><ResidentAccount /></DashboardLayout></ProtectedRoute>} />

      <Route path="/vendor" element={<ProtectedRoute role="vendor"><DashboardLayout role="vendor"><VendorOverview /></DashboardLayout></ProtectedRoute>} />
      <Route path="/vendor/publications" element={<ProtectedRoute role="vendor"><DashboardLayout role="vendor"><VendorPublications /></DashboardLayout></ProtectedRoute>} />
      <Route path="/vendor/analytics" element={<ProtectedRoute role="vendor"><DashboardLayout role="vendor"><VendorAnalytics /></DashboardLayout></ProtectedRoute>} />
      <Route path="/vendor/account" element={<ProtectedRoute role="vendor"><DashboardLayout role="vendor"><VendorAccount /></DashboardLayout></ProtectedRoute>} />

      <Route path="/unauthorized" element={<Unauthorized />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
