import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { Alert, EmptyState, Modal, SearchInput, Spinner } from "../components/UI.jsx";

export default function AdminPublications() {
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", type: "", price_monthly: "" });
  const [submitting, setSubmitting] = useState(false);

  const fetchPublications = async () => {
    setLoading(true);
    try { const response = await api.get("/publications"); setPublications(response.data); }
    catch (requestError) { setError(requestError.response?.data?.error || "Could not load publications."); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchPublications(); }, []);

  const types = useMemo(() => [...new Set(publications.map((item) => item.type).filter(Boolean))].sort(), [publications]);
  const filtered = publications.filter((item) => (typeFilter === "all" || item.type === typeFilter) && `${item.name} ${item.type}`.toLowerCase().includes(search.toLowerCase()));
  const openCreate = () => { setEditing("create"); setForm({ name: "", type: "", price_monthly: "" }); setError(""); setMessage(""); };
  const openEdit = (publication) => { setEditing(publication); setForm({ name: publication.name, type: publication.type, price_monthly: publication.price_monthly }); setError(""); setMessage(""); };
  const submit = async (event) => {
    event.preventDefault();
    const price = Number(form.price_monthly);
    if (!form.name.trim() || !form.type.trim()) { setError("Name and publication type are required."); return; }
    if (!Number.isFinite(price) || price < 0) { setError("Enter a valid monthly price."); return; }
    setSubmitting(true); setError(""); setMessage("");
    try {
      if (editing === "create") await api.post("/publications", { name: form.name.trim(), type: form.type.trim(), price_monthly: price });
      else await api.patch(`/publications/${editing.id}`, { name: form.name.trim(), type: form.type.trim(), price_monthly: price });
      setMessage(editing === "create" ? "Publication added successfully." : "Publication updated successfully.");
      setEditing(null); await fetchPublications();
    } catch (requestError) { setError(requestError.response?.data?.error || "Could not save publication."); }
    finally { setSubmitting(false); }
  };
  if (loading) return <Spinner label="Loading publications..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">CATALOG MANAGEMENT</p><h1>Publications</h1><p>Add and maintain newspapers and magazines.</p></div><button className="button button-primary" onClick={openCreate}><span>+</span> Add publication</button></div>
      <Alert type="success">{message}</Alert><Alert>{error}</Alert>
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search publications..." /><select className="filter-select" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="all">All types</option>{types.map((type) => <option key={type} value={type}>{type}</option>)}</select></div>
      {filtered.length === 0 ? <EmptyState title="No publications found" text="Add a publication or adjust your filters." /> : (
        <div className="card table-wrap"><table><thead><tr><th>Publication</th><th>Type</th><th>Monthly price</th><th className="align-right">Actions</th></tr></thead><tbody>{filtered.map((publication) => <tr key={publication.id}><td><strong>{publication.name}</strong></td><td>{publication.type}</td><td><strong>₹{Number(publication.price_monthly).toFixed(2)}</strong></td><td><div className="table-actions"><button className="button button-secondary button-small" onClick={() => openEdit(publication)}>Edit</button></div></td></tr>)}</tbody></table></div>
      )}
      <Modal open={Boolean(editing)} title={editing === "create" ? "Add publication" : "Edit publication"} onClose={() => setEditing(null)} footer={<><button className="button button-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="button button-primary" form="publication-form" type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save publication"}</button></>}>
        <form id="publication-form" onSubmit={submit}>
          <div className="field"><label htmlFor="publication-name">Publication name</label><input id="publication-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="The Daily Times" /></div>
          <div className="field"><label htmlFor="publication-type">Type</label><input id="publication-type" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} placeholder="Newspaper or Magazine" /></div>
          <div className="field"><label htmlFor="publication-price">Monthly price (₹)</label><input id="publication-price" type="number" min="0" step="0.01" value={form.price_monthly} onChange={(event) => setForm({ ...form, price_monthly: event.target.value })} placeholder="0.00" /></div>
        </form>
      </Modal>
    </div>
  );
}
