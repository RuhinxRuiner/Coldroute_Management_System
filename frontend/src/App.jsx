import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import { MODULES } from "./modules.js";
import Layout from "./components/Layout.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import ModulePage from "./pages/ModulePage.jsx";
import UsersPage from "./pages/UsersPage.jsx";
import TemperaturePage from "./pages/TemperaturePage.jsx"; // features 4 + 5 (Member 2)
import DeliveriesPage from "./pages/DeliveriesPage.jsx";   // features 5 + 6 (Member 2)

// pages that have their own screen instead of the generic ModulePage
const PAGES = { "/users": UsersPage, "/temperature": TemperaturePage, "/deliveries": DeliveriesPage };
const ShowPage = ({ page: Page }) => <Page />;

// Wrapper: signed-out visitors go to /login, and a page the role may not see shows a message.
function Guard({ perm, children }) {
  const { user, loading, can } = useAuth();
  if (loading) return <div className="center-screen muted">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!can(perm)) return <div className="empty">Your role does not have access to this page.</div>;
  return children;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen muted">Loading…</div>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />

      <Route element={user ? <Layout /> : <Navigate to="/login" replace />}>
        <Route index element={<Guard perm="dashboard.view"><Dashboard /></Guard>} />
        {MODULES.filter((m) => m.path !== "/").map((m) => (
          <Route
            key={m.path}
            path={m.path}
            element={<Guard perm={m.perm}>{PAGES[m.path] ? <ShowPage page={PAGES[m.path]} /> : <ModulePage module={m} />}</Guard>}
          />
        ))}
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
