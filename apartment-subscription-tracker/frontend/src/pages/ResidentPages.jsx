import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/useAuth.js";
import { Alert, Badge, EmptyState, Modal, SearchInput, Spinner, StatCard } from "../components/UI.jsx";

function useApartmentSubscriptions() {
  const { user } = useAuth();
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const apartmentId = user?.apartment_id;
  const load = async () => {
    if (!apartmentId) { setLoading(false); return; }
    setLoading(true);
    try { const response = await api.get(`/apartments/${apartmentId}/subscriptions`); setSubscriptions(response.data); }
    catch (requestError) { setError(requestError.response?.data?.error || "Could not load subscriptions."); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    if (!apartmentId) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    api.get(`/apartments/${apartmentId}/subscriptions`)
      .then((response) => { if (active) setSubscriptions(response.data); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.error || "Could not load subscriptions."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [apartmentId]);
  return { subscriptions, loading, error, load };
}

export function ResidentOverview() {
  const { user } = useAuth();
  const { subscriptions, loading, error } = useApartmentSubscriptions();
  const [publications, setPublications] = useState([]);
  useEffect(() => { api.get("/publications").then((response) => setPublications(response.data)).catch(() => {}); }, []);
  const total = subscriptions.reduce((sum, item) => sum + Number(item.price_monthly || 0), 0);
  if (loading) return <Spinner label="Loading overview..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">RESIDENT PORTAL</p><h1>Overview</h1><p>Welcome back, {user?.email}</p></div></div>
      <Alert>{error}</Alert>
      <div className="stats-grid">
        <StatCard label="Active subscriptions" value={subscriptions.length} icon="card" tone="blue" />
        <StatCard label="Monthly bill" value={`₹${total.toFixed(2)}`} icon="card" tone="green" />
        <StatCard label="Available publications" value={publications.length} icon="newspaper" tone="violet" />
        <StatCard label="Apartment" value={subscriptions[0]?.unit_number || user?.apartment_id || "—"} icon="building" tone="amber" />
      </div>
      <div className="dashboard-grid">
        <section className="card"><div className="card-header"><div><h2>Current subscriptions</h2><p>Your active publications</p></div><Link className="text-link" to="/resident/subscriptions">View all</Link></div>{subscriptions.length === 0 ? <p className="muted padded">No active subscriptions.</p> : <div className="list">{subscriptions.slice(0, 5).map((item) => <div className="list-row" key={item.id}><div className="building-icon"><IconText name="N" /></div><div className="list-copy"><strong>{item.name}</strong><span>{item.type}</span></div><Badge tone="success">Active</Badge></div>)}</div>}</section>
        <section className="card"><div className="card-header"><div><h2>Discover publications</h2><p>Browse the available catalog</p></div><Link className="text-link" to="/resident/publications">Browse</Link></div>{publications.length === 0 ? <p className="muted padded">No publications available.</p> : <div className="list">{publications.slice(0, 5).map((item) => <div className="list-row" key={item.id}><div className="building-icon"><IconText name="N" /></div><div className="list-copy"><strong>{item.name}</strong><span>{item.type} · ₹{Number(item.price_monthly).toFixed(2)}</span></div></div>)}</div>}</section>
      </div>
    </div>
  );
}

function IconText({ name }) { return <span>{name}</span>; }

export function ResidentApartment() {
  const { user } = useAuth();
  const { subscriptions, loading, error } = useApartmentSubscriptions();
  if (loading) return <Spinner label="Loading apartment..." />;
  const unitNumber = subscriptions[0]?.unit_number;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">PROPERTY</p><h1>My apartment</h1><p>Your apartment details and active publications.</p></div></div>
      <Alert>{error}</Alert>
      <div className="dashboard-grid">
        <section className="card apartment-summary"><div className="building-icon building-icon-large"><span>◆</span></div><div><p>Apartment</p><h2>{unitNumber || "Unit " + (user?.apartment_id || "—")}</h2><span>Floor information is available from the administrator inventory.</span></div></section>
        <section className="card"><div className="card-header"><div><h2>Active subscriptions</h2><p>Publications delivered to this apartment</p></div></div>{subscriptions.length === 0 ? <p className="muted padded">No active subscriptions.</p> : <div className="list">{subscriptions.map((item) => <div className="list-row" key={item.id}><div className="building-icon"><span>N</span></div><div className="list-copy"><strong>{item.name}</strong><span>{item.type}</span></div><strong>₹{Number(item.price_monthly).toFixed(2)}</strong></div>)}</div>}</section>
      </div>
    </div>
  );
}

export function ResidentBilling() {
  const { user } = useAuth();
  const [bill, setBill] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { subscriptions, loading: subscriptionsLoading } = useApartmentSubscriptions();
  useEffect(() => {
    if (!user?.apartment_id) { setLoading(false); return; }
    api.get(`/apartments/${user.apartment_id}/bill`)
      .then((response) => setBill(response.data))
      .catch((requestError) => setError(requestError.response?.data?.error || "Could not load billing information."))
      .finally(() => setLoading(false));
  }, [user?.apartment_id]);
  if (loading || subscriptionsLoading) return <Spinner label="Loading billing..." />;
  const total = subscriptions.reduce((sum, item) => sum + Number(item.price_monthly || 0), 0);
  const unitNumber = subscriptions[0]?.unit_number || bill[0]?.unit_number;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">BILLING</p><h1>Monthly bill</h1><p>Current month subscription charges.</p></div></div>
      <Alert>{error}</Alert>
      {subscriptions.length === 0 ? <EmptyState title="No active subscriptions" text="There are no current charges for your apartment." /> : (
        <div className="billing-layout">
          <section className="card table-wrap"><table><thead><tr><th>Publication</th><th>Type</th><th className="align-right">Monthly price</th></tr></thead><tbody>{subscriptions.map((item) => <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.type}</td><td className="align-right">₹{Number(item.price_monthly).toFixed(2)}</td></tr>)}</tbody></table></section>
          <aside className="bill-summary"><p>Apartment</p><h2>{unitNumber || "—"}</h2><div className="bill-total"><span>Monthly total</span><strong>₹{total.toFixed(2)}</strong></div><p className="muted">Billing is informational. No payment processing is available.</p></aside>
        </div>
      )}
    </div>
  );
}

export function ResidentAccount() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = async () => { await logout(); navigate("/login", { replace: true }); };
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">ACCOUNT</p><h1>Profile</h1><p>View your account information.</p></div></div>
      <section className="card account-card">
        <div className="avatar avatar-large">{user?.email?.charAt(0).toUpperCase() || "U"}</div>
        <div className="account-details"><div><span>Email address</span><strong>{user?.email || "—"}</strong></div><div><span>Role</span><strong className="capitalize">{user?.role || "Resident"}</strong></div><div><span>Apartment ID</span><strong>{user?.apartment_id || "Not assigned"}</strong></div></div>
        <button className="button button-danger-ghost" onClick={handleLogout}>Log out</button>
      </section>
    </div>
  );
}

export function ResidentSubscriptions() {
  const { subscriptions, loading, error, load } = useApartmentSubscriptions();
  const [search, setSearch] = useState("");
  const [cancelId, setCancelId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const filtered = subscriptions.filter((item) => `${item.name} ${item.type}`.toLowerCase().includes(search.toLowerCase()));
  const cancel = async () => {
    setSubmitting(true); setActionError("");
    try { await api.patch(`/subscriptions/${cancelId}/cancel`); setMessage("Subscription cancelled successfully."); setCancelId(null); await load(); }
    catch (requestError) { setActionError(requestError.response?.data?.error || "Could not cancel subscription."); }
    finally { setSubmitting(false); }
  };
  if (loading) return <Spinner label="Loading subscriptions..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">SUBSCRIPTIONS</p><h1>My subscriptions</h1><p>Manage publications subscribed to your apartment.</p></div></div>
      <Alert type="success">{message}</Alert><Alert>{actionError || error}</Alert>
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search subscriptions..." /></div>
      {filtered.length === 0 ? <EmptyState title="No active subscriptions" text="Browse available publications to add your first subscription." action={<Link className="button button-primary" to="/resident/publications">Browse publications</Link>} /> : (
        <div className="card table-wrap"><table><thead><tr><th>Publication</th><th>Type</th><th>Monthly price</th><th>Status</th><th className="align-right">Actions</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.type}</td><td>₹{Number(item.price_monthly).toFixed(2)}</td><td><Badge tone="success">Active</Badge></td><td><div className="table-actions"><button className="button button-danger-ghost button-small" onClick={() => setCancelId(item.id)}>Cancel</button></div></td></tr>)}</tbody></table></div>
      )}
      <Modal open={Boolean(cancelId)} title="Cancel subscription?" onClose={() => setCancelId(null)} footer={<><button className="button button-secondary" onClick={() => setCancelId(null)}>Keep subscription</button><button className="button button-danger" onClick={cancel} disabled={submitting}>{submitting ? "Cancelling..." : "Cancel subscription"}</button></>}><p>This will deactivate the publication for your apartment.</p></Modal>
    </div>
  );
}

export function ResidentPublications() {
  const { user } = useAuth();
  const { subscriptions, load } = useApartmentSubscriptions();
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [subscribingId, setSubscribingId] = useState(null);
  useEffect(() => { api.get("/publications").then((response) => setPublications(response.data)).catch((requestError) => setError(requestError.response?.data?.error || "Could not load publications.")).finally(() => setLoading(false)); }, []);
  const subscribedPublicationIds = useMemo(
    () => new Set(subscriptions.map((item) => String(item.publication_id))),
    [subscriptions],
  );
  const subscribe = async (publication) => {
    setSubscribingId(publication.id); setError(""); setMessage("");
    try {
      await api.post("/subscriptions", { apartment_id: Number(user.apartment_id), publication_id: publication.id, start_date: new Date().toISOString().slice(0, 10) });
      setMessage(`${publication.name} subscribed successfully.`);
      await load();
    } catch (requestError) { setError(requestError.response?.data?.error || "Could not subscribe."); }
    finally { setSubscribingId(null); }
  };
  const filtered = publications.filter((item) => `${item.name} ${item.type}`.toLowerCase().includes(search.toLowerCase()));
  if (loading) return <Spinner label="Loading publications..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">PUBLICATIONS</p><h1>Available publications</h1><p>Subscribe publications to your apartment.</p></div></div>
      <Alert type="success">{message}</Alert><Alert>{error}</Alert>
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search publications..." /></div>
      {filtered.length === 0 ? <EmptyState title="No publications found" text="Try a different search." /> : <div className="publication-grid">{filtered.map((publication) => { const subscribed = subscribedPublicationIds.has(String(publication.id)); return <article className="publication-card" key={publication.id}><div className="publication-avatar"><span>{publication.name.charAt(0).toUpperCase()}</span></div><div className="publication-copy"><Badge tone="neutral">{publication.type}</Badge><h3>{publication.name}</h3><p><strong>₹{Number(publication.price_monthly).toFixed(2)}</strong> / month</p></div><button className={`button ${subscribed ? "button-secondary" : "button-primary"} button-block`} disabled={subscribed || subscribingId !== null} onClick={() => subscribe(publication)}>{subscribingId === publication.id ? "Subscribing..." : subscribed ? "Subscribed" : "Subscribe"}</button></article>; })}</div>}
    </div>
  );
}
