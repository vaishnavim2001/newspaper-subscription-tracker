import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth.js";
import { Icon } from "../components/UI.jsx";

export default function DashboardLayout({ role, children }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const adminLinks = [
    ["Overview", "/admin", "grid"],
    ["Residents", "/admin/residents", "users"],
    ["Apartments", "/admin/apartments", "building"],
    ["Publications", "/admin/publications", "newspaper"],
    ["Registrations", "/admin/registrations", "clock"],
    ["Subscriptions", "/admin/subscriptions", "card"],
  ];
  const residentLinks = [
    ["Overview", "/resident", "grid"],
    ["My subscriptions", "/resident/subscriptions", "card"],
    ["Available publications", "/resident/publications", "newspaper"],
    ["My apartment", "/resident/apartment", "building"],
    ["Billing", "/resident/billing", "card"],
    ["Account", "/resident/account", "users"],
  ];
  const vendorLinks = [
    ["Overview", "/vendor", "grid"],
    ["My Publications", "/vendor/publications", "newspaper"],
    ["Subscription Analytics", "/vendor/analytics", "card"],
    ["Profile", "/vendor/account", "users"],
  ];
  const links = role === "admin" ? adminLinks : role === "vendor" ? vendorLinks : residentLinks;

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="dashboard">
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><Icon name="newspaper" /></div><div><strong>Apartment</strong><span>Subscription Tracker</span></div></div>
        <nav className="side-nav" aria-label="Primary navigation">
          {links.map(([label, to, icon]) => (
            <NavLink key={to} to={to} end={to === "/admin" || to === "/resident" || to === "/vendor"} onClick={() => setOpen(false)}>
              <Icon name={icon} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="sidebar-logout" type="button" onClick={handleLogout}><Icon name="logout" /><span>Log out</span></button>
      </aside>
      {open && <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <div className="dashboard-main">
        <header className="topbar">
          <button className="mobile-menu" type="button" onClick={() => setOpen(true)} aria-label="Open navigation"><Icon name="menu" /></button>
          <div className="topbar-title">{role === "admin" ? "Administrator" : role === "vendor" ? "Vendor" : "Resident"} portal</div>
          <div className="account-menu">
            <div className="avatar">{user?.email?.charAt(0).toUpperCase() || "U"}</div>
            <div className="account-copy"><strong>{user?.email || "Account"}</strong><span>{role}</span></div>
          </div>
        </header>
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
