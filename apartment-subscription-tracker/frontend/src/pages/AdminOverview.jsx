import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { Alert, Badge, Spinner, StatCard } from "../components/UI.jsx";

export default function AdminOverview() {
  const [data, setData] = useState({ users: [], apartments: [], publications: [], pending: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([api.get("/users"), api.get("/apartments"), api.get("/publications"), api.get("/admin/registrations/pending")])
      .then(([users, apartments, publications, pending]) => setData({ users: users.data, apartments: apartments.data, publications: publications.data, pending: pending.data }))
      .catch((requestError) => setError(requestError.response?.data?.error || "Could not load dashboard data."))
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <Spinner label="Loading overview..." />;
  const residents = data.users.filter((user) => user.role === "resident");
  const pendingResidents = data.pending.filter((item) => item.role === "resident");
  const pendingVendors = data.pending.filter((item) => item.role === "vendor");
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">ADMINISTRATION</p><h1>Overview</h1><p>Monitor residents, apartments, publications, and registrations.</p></div></div>
      <Alert>{error}</Alert>
      <div className="stats-grid">
        <StatCard label="Total residents" value={residents.length} icon="users" tone="blue" />
        <StatCard label="Total apartments" value={data.apartments.length} icon="building" tone="violet" />
        <StatCard label="Publications" value={data.publications.length} icon="newspaper" tone="green" />
        <StatCard label="Pending registrations" value={data.pending.length} icon="clock" tone="amber" />
      </div>
      <div className="dashboard-grid">
        <section className="card">
        <div className="card-header"><div><h2>Resident requests</h2><p>Residents awaiting approval</p></div><Link className="text-link" to="/admin/registrations">Review</Link></div>
        {pendingResidents.length === 0 ? <p className="muted padded">No pending resident requests.</p> : <div className="list">{pendingResidents.slice(0, 5).map((item) => <div className="list-row" key={item.id}><div className="avatar avatar-small">{item.email.charAt(0).toUpperCase()}</div><div className="list-copy"><strong>{item.email}</strong><span>Apartment {item.unit_number}, Floor {item.floor}</span></div><Badge tone="warning">Pending</Badge></div>)}</div>}
        </section>
        <section className="card">
        <div className="card-header"><div><h2>Vendor requests</h2><p>Vendors awaiting approval</p></div><Link className="text-link" to="/admin/registrations">Review</Link></div>
        {pendingVendors.length === 0 ? <p className="muted padded">No pending vendor requests.</p> : <div className="list">{pendingVendors.slice(0, 5).map((item) => <div className="list-row" key={item.id}><div className="avatar avatar-small">{item.email.charAt(0).toUpperCase()}</div><div className="list-copy"><strong>{item.email}</strong><span>Vendor account request</span></div><Badge tone="warning">Pending</Badge></div>)}</div>}
        </section>
        <section className="card">
          <div className="card-header"><div><h2>Apartment inventory</h2><p>Registered apartment units</p></div><Link className="text-link" to="/admin/apartments">Manage</Link></div>
          {data.apartments.length === 0 ? <p className="muted padded">No apartments found.</p> : <div className="list">{data.apartments.slice(0, 5).map((apartment) => <div className="list-row" key={apartment.id}><div className="building-icon"><span>◆</span></div><div className="list-copy"><strong>Apartment {apartment.unit_number}</strong><span>Floor {apartment.floor}</span></div></div>)}</div>}
        </section>
      </div>
    </div>
  );
}
