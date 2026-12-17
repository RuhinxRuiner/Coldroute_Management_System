import { useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import { useAuth } from "../auth.jsx";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password); // on success the router redirects to the dashboard
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <form className="auth-form" onSubmit={submit}>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to manage your cold chain.</p>

        <label>Email
          <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@coldroute.com" />
        </label>
        <label>Password
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </label>

        {error && <div className="form-error">{error}</div>}
        <button className="btn primary full lg" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>

        <p className="muted small center">New here? <Link to="/register">Request an account</Link></p>
      </form>
    </AuthShell>
  );
}
