import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/useAuth.js";
import { Alert, Badge, EmptyState, Modal, Spinner, StatCard } from "../components/UI.jsx";

function csvCell(value) {
  let cell = String(value ?? "");
  if (/^[\s\p{Cc}\p{Cf}]*[=+\-@]/u.test(cell)) {
    cell = `'${cell}`;
  }
  return `"${cell.replaceAll('"', '""')}"`;
}

const emptyForm = {
  name: "",
  type: "newspaper",
  description: "",
  language: "English",
  price_monthly: "",
};

export function VendorOverview() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/vendor/dashboard")
      .then((response) => setDashboard(response.data))
      .catch((requestError) => setError(requestError.response?.data?.error || "Could not load vendor dashboard."));
  }, []);

  if (!dashboard && !error) return <Spinner label="Loading vendor dashboard..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">VENDOR PORTAL</p><h1>Overview</h1><p>Your publication catalog and apartment subscription totals.</p></div></div>
      <Alert>{error}</Alert>
      {dashboard && (
        <>
          <div className="stats-grid">
            <StatCard label="Total publications" value={dashboard.total_publications} icon="newspaper" tone="blue" />
            <StatCard label="Newspapers" value={dashboard.newspapers} icon="newspaper" tone="violet" />
            <StatCard label="Magazines" value={dashboard.magazines} icon="newspaper" tone="green" />
            <StatCard label="Active apartment subscriptions" value={dashboard.total_active_apartment_subscriptions} icon="card" tone="amber" />
          </div>
          <div className="dashboard-grid">
            <section className="card">
              <div className="card-header"><div><h2>My publications</h2><p>Catalog availability and active subscriptions</p></div></div>
              {dashboard.publications.length === 0 ? <p className="muted padded">No publications yet.</p> : (
                <div className="list">{dashboard.publications.slice(0, 5).map((publication) => (
                  <div className="list-row" key={publication.id}>
                    <div className="building-icon">{publication.name.charAt(0).toUpperCase()}</div>
                    <div className="list-copy"><strong>{publication.name}</strong><span>{publication.type} · {publication.active_subscription_count} active subscriptions</span></div>
                    <Badge tone={publication.is_active ? "success" : "neutral"}>{publication.is_active ? "Active" : "Archived"}</Badge>
                  </div>
                ))}</div>
              )}
            </section>
            <section className="card">
              <div className="card-header"><div><h2>Most popular</h2><p>Ranked by active apartment subscriptions</p></div></div>
              {dashboard.most_popular.length === 0 ? <p className="muted padded">No subscription data yet.</p> : (
                <div className="list">{dashboard.most_popular.map((publication, index) => (
                  <div className="list-row" key={publication.id}>
                    <div className="building-icon">{index + 1}</div>
                    <div className="list-copy"><strong>{publication.name}</strong><span>{publication.type}</span></div>
                    <strong>{publication.active_subscription_count}</strong>
                  </div>
                ))}</div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export function VendorPublications() {
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [archiveId, setArchiveId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const response = await api.get("/vendor/publications");
      setPublications(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not load publications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing("create");
    setForm(emptyForm);
    setError("");
    setMessage("");
  };

  const openEdit = (publication) => {
    setEditing(publication);
    setForm({
      name: publication.name,
      type: publication.type,
      description: publication.description || "",
      language: publication.language || "English",
      price_monthly: publication.price_monthly,
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    const price = Number(form.price_monthly);
    if (!form.name.trim() || !["newspaper", "magazine"].includes(form.type)) {
      setError("Name and publication type are required.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError("Enter a valid monthly price.");
      return;
    }
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        description: form.description.trim(),
        language: form.language.trim() || "English",
        price_monthly: price,
        is_active: editing === "create" ? true : editing.is_active,
      };
      if (editing === "create") await api.post("/vendor/publications", payload);
      else await api.put(`/vendor/publications/${editing.id}`, payload);
      setMessage(editing === "create" ? "Publication added successfully." : "Publication updated successfully.");
      setEditing(null);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not save publication.");
    } finally {
      setSubmitting(false);
    }
  };

  const archive = async () => {
    setSubmitting(true);
    setError("");
    try {
      await api.patch(`/vendor/publications/${archiveId}/archive`);
      setMessage("Publication archived successfully.");
      setArchiveId(null);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not archive publication.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner label="Loading publications..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">CATALOG MANAGEMENT</p><h1>My publications</h1><p>Add, edit, and archive your newspaper and magazine catalog.</p></div><button className="button button-primary" onClick={openCreate}><span>+</span> Add publication</button></div>
      <Alert type="success">{message}</Alert><Alert>{error}</Alert>
      {publications.length === 0 ? <EmptyState title="No publications yet" text="Add your first newspaper or magazine." /> : (
        <div className="card table-wrap">
          <table><thead><tr><th>Publication</th><th>Type</th><th>Language</th><th>Monthly price</th><th>Active subscriptions</th><th>Status</th><th className="align-right">Actions</th></tr></thead>
            <tbody>{publications.map((publication) => (
              <tr key={publication.id}>
                <td><strong>{publication.name}</strong></td><td className="capitalize">{publication.type}</td><td>{publication.language}</td>
                <td><strong>₹{Number(publication.price_monthly).toFixed(2)}</strong></td><td>{publication.active_subscription_count}</td>
                <td><Badge tone={publication.is_active ? "success" : "neutral"}>{publication.is_active ? "Active" : "Archived"}</Badge></td>
                <td><div className="table-actions"><button className="button button-secondary button-small" onClick={() => openEdit(publication)}>Edit</button>{publication.is_active && <button className="button button-danger-ghost button-small" onClick={() => setArchiveId(publication.id)}>Archive</button>}</div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <Modal open={Boolean(editing)} title={editing === "create" ? "Add publication" : "Edit publication"} onClose={() => setEditing(null)} footer={<><button className="button button-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="button button-primary" form="vendor-publication-form" type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save publication"}</button></>}>
        <form id="vendor-publication-form" onSubmit={submit}>
          <div className="field"><label htmlFor="vendor-publication-name">Publication name</label><input id="vendor-publication-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div>
          <div className="field"><label htmlFor="vendor-publication-type">Type</label><select id="vendor-publication-type" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option value="newspaper">Newspaper</option><option value="magazine">Magazine</option></select></div>
          <div className="field"><label htmlFor="vendor-publication-language">Language</label><input id="vendor-publication-language" value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })} /></div>
          <div className="field"><label htmlFor="vendor-publication-description">Description</label><input id="vendor-publication-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></div>
          <div className="field"><label htmlFor="vendor-publication-price">Monthly price (₹)</label><input id="vendor-publication-price" type="number" min="0" step="0.01" value={form.price_monthly} onChange={(event) => setForm({ ...form, price_monthly: event.target.value })} /></div>
        </form>
      </Modal>
      <Modal open={Boolean(archiveId)} title="Archive publication?" onClose={() => setArchiveId(null)} footer={<><button className="button button-secondary" onClick={() => setArchiveId(null)}>Cancel</button><button className="button button-danger" onClick={archive} disabled={submitting}>{submitting ? "Archiving..." : "Archive"}</button></>}><p>This hides the publication from new resident subscriptions. Existing subscription history is preserved.</p></Modal>
    </div>
  );
}

export function VendorAnalytics() {
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/vendor/analytics")
      .then((response) => setAnalytics(response.data))
      .catch((requestError) => setError(requestError.response?.data?.error || "Could not load analytics."));
  }, []);

  const exportCsv = () => {
    const rows = [["Publication", "Type", "Monthly price", "Active apartment subscriptions", "Availability"]];
    analytics.publications.forEach((publication) => rows.push([
      publication.name,
      publication.type,
      publication.price_monthly,
      publication.active_subscription_count,
      publication.is_active ? "Active" : "Archived",
    ]));
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "vendor-publication-subscription-summary.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!analytics && !error) return <Spinner label="Loading analytics..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">ANALYTICS</p><h1>Subscription analytics</h1><p>Aggregated apartment-level subscription data for your publications.</p></div>{analytics && <button className="button button-primary" onClick={exportCsv}>Export CSV</button>}</div>
      <Alert>{error}</Alert>
      {analytics && (
        <>
          <div className="stats-grid">
            <StatCard label="Active apartment subscriptions" value={analytics.total_active_apartment_subscriptions} icon="card" tone="blue" />
            <StatCard label="Newspapers" value={analytics.publication_type_breakdown.newspapers} icon="newspaper" tone="violet" />
            <StatCard label="Magazines" value={analytics.publication_type_breakdown.magazines} icon="newspaper" tone="green" />
            <StatCard label="Popular publication" value={analytics.most_popular[0]?.name || "—"} icon="card" tone="amber" />
          </div>
          {analytics.publications.length === 0 ? <EmptyState title="No analytics available" text="Add publications to begin collecting subscription totals." /> : (
            <div className="card table-wrap"><table><thead><tr><th>Publication</th><th>Type</th><th>Monthly price</th><th>Active apartment subscriptions</th><th>Status</th></tr></thead><tbody>{analytics.publications.map((publication) => <tr key={publication.id}><td><strong>{publication.name}</strong></td><td className="capitalize">{publication.type}</td><td>₹{Number(publication.price_monthly).toFixed(2)}</td><td>{publication.active_subscription_count}</td><td><Badge tone={publication.is_active ? "success" : "neutral"}>{publication.is_active ? "Active" : "Archived"}</Badge></td></tr>)}</tbody></table></div>
          )}
        </>
      )}
    </div>
  );
}

export function VendorAccount() {
  const { user, logout } = useAuth();
  const [error, setError] = useState("");
  const handleLogout = async () => {
    try { await logout(); window.location.assign("/login"); }
    catch { setError("Could not log out."); }
  };
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">ACCOUNT</p><h1>Profile</h1><p>Your vendor account information.</p></div></div>
      <Alert>{error}</Alert>
      <section className="card account-card"><div className="avatar avatar-large">{user?.email?.charAt(0).toUpperCase() || "V"}</div><div className="account-details"><div><span>Email address</span><strong>{user?.email || "—"}</strong></div><div><span>Role</span><strong className="capitalize">Vendor</strong></div><div><span>Approval</span><strong>Approved</strong></div></div><button className="button button-danger-ghost" onClick={handleLogout}>Log out</button></section>
    </div>
  );
}
