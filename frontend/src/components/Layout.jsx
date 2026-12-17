import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, ChevronDown, LogOut, Search, Snowflake } from "lucide-react";
import { useAuth } from "../auth.jsx";
import { GROUP_ORDER, MODULES } from "../modules.js";

export default function Layout() {
  const { user, logout, can } = useAuth();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();

  // keep only the pages this role may open, then group them for the sidebar
  const allowed = MODULES.filter((m) => can(m.perm));
  const current = MODULES.find((m) => (m.path === "/" ? pathname === "/" : pathname.startsWith(m.path)));
  const today = new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo"><Snowflake size={20} /></div>
          <div className="brand-text">
            <strong>ColdRoute</strong>
            <span>{user.role}</span>
          </div>
        </div>

        <div className="search">
          <Search size={15} />
          <input placeholder="Search anything" aria-label="Search" />
          <kbd>Ctrl K</kbd>
        </div>

        <nav>
          {GROUP_ORDER.map((g) => {
            const items = allowed.filter((m) => m.group === g);
            if (!items.length) return null;
            return (
              <div key={g} className="nav-group">
                {g !== "Overview" && <div className="nav-title">{g}</div>}
                {items.map((m) => (
                  <NavLink key={m.path} to={m.path} end={m.path === "/"} className="nav-item">
                    <m.icon size={17} />
                    <span>{m.label}</span>
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="user-box">
          {menu && <button className="logout" onClick={logout}><LogOut size={15} /> Sign out</button>}
          <button className="user-btn" onClick={() => setMenu(!menu)}>
            <div className="avatar">{user.initials}</div>
            <div className="user-text">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
            <ChevronDown size={15} className={menu ? "flip" : ""} />
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="crumbs">
            <span>ColdRoute</span>
            {current && current.group !== "Overview" && <><b>/</b><span>{current.group}</span></>}
            {current && <><b>/</b><strong>{current.label}</strong></>}
          </div>
          <div className="top-right">
            <span className="date">{today}</span>
            <button className="icon-btn" aria-label="Notifications"><Bell size={17} /><i /></button>
          </div>
        </header>
        <div className="content"><Outlet /></div>
      </div>
    </div>
  );
}
