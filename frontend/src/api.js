// Tiny fetch wrapper: adds the token, throws Error(message) on failure.
const TOKEN_KEY = "coldroute_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("Cannot reach the server. Is the Python API running?");
  }

  // read as text first: a crashed server can answer with plain text, not JSON
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { /* not JSON */ }

  if (!res.ok) {
    // expired / invalid session: drop it and tell the app to show the login page
    if (res.status === 401 && path !== "/auth/login") {
      setToken(null);
      window.dispatchEvent(new Event("coldroute:logout"));
    }
    const d = data.detail;
    const msg = Array.isArray(d)
      ? d.map((e) => e.msg).join(", ")
      : d || `Server error (${res.status}). Look at the Python terminal for the full message.`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}
