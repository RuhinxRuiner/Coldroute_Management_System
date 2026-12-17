import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import AuthShell from "../components/AuthShell.jsx";

export default function Register() {
  const [roles, setRoles] = useState([]);
  const [f, setF] = useState({ first_name: "", middle_name: "", last_name: "", email: "", password: "", role_name: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/roles")
      .then((r) => { setRoles(r); setF((x) => ({ ...x, role_name: r[0] ?? "" })); })
      .catch((e) => setError(e.message));
  }, []);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api("/auth/register", { method: "POST", body: f });
      setDone(r.message);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  if (done)
    return (
      <AuthShell>
        <div className="auth-form">
          <h1>Request sent</h1>
          <p className="muted">{done}</p>
          <Link className="btn primary full lg" to="/login">Back to sign in</Link>
        </div>
      </AuthShell>
    );

  return (
    <AuthShell>
      <form className="auth-form" onSubmit={submit}>
        <h1>Request an account</h1>
        <p className="muted">A Warehouse Manager reviews every new account.</p>

        <div className="row3">
          <label>First name<input required value={f.first_name} onChange={set("first_name")} /></label>
          <label>Middle<input value={f.middle_name} onChange={set("middle_name")} /></label>
          <label>Last name<input required value={f.last_name} onChange={set("last_name")} /></label>
        </div>
        <label>Email<input type="email" required value={f.email} onChange={set("email")} /></label>
        <label>Password (8+ characters)<input type="password" required minLength={8} maxLength={72} value={f.password} onChange={set("password")} /></label>
        <label>Requested role
          <select value={f.role_name} onChange={set("role_name")}>
            {roles.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>

        {error && <div className="form-error">{error}</div>}
        <button className="btn primary full lg" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
        <p className="muted small center">Already approved? <Link to="/login">Sign in</Link></p>
      </form>
    </AuthShell>
  );
}
