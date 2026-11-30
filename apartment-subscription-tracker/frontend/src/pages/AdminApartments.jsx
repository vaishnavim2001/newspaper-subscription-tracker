import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { Alert, EmptyState, Modal, SearchInput, Spinner } from "../components/UI.jsx";

export default function AdminApartments() {
  const [apartments, setApartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [floorFilter, setFloorFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ unit_number: "", floor: "" });
  const [submitting, setSubmitting] = useState(false);

  const fetchApartments = async () => {
    setLoading(true);
    try { const response = await api.get("/apartments"); setApartments(response.data); }
    catch (requestError) { setError(requestError.response?.data?.error || "Could not load apartments."); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchApartments(); }, []);

  const floors = useMemo(() => [...new Set(apartments.map((item) => item.floor))].sort((a, b) => Number(a) - Number(b)), [apartments]);
  const filtered = apartments.filter((item) => (floorFilter === "all" || String(item.floor) === floorFilter) && String(item.unit_number).toLowerCase().includes(search.toLowerCase()));

  const openCreate = () => { setEditing("create"); setForm({ unit_number: "", floor: "" }); setError(""); setMessage(""); };
  const openEdit = (apartment) => { setEditing(apartment); setForm({ unit_number: apartment.unit_number, floor: apartment.floor }); setError(""); setMessage(""); };
  const submit = async (event) => {
    event.preventDefault();
    if (!String(form.unit_number).trim() || form.floor === "") { setError("Unit number and floor are required."); return; }
    setSubmitting(true); setError(""); setMessage("");
    try {
      if (editing === "create") await api.post("/apartments", { unit_number: form.unit_number.trim(), floor: Number(form.floor) });
      else await api.patch(`/apartments/${editing.id}`, { unit_number: form.unit_number.trim(), floor: Number(form.floor) });
      setMessage(editing === "create" ? "Apartment added successfully." : "Apartment updated successfully.");
      setEditing(null); await fetchApartments();
    } catch (requestError) { setError(requestError.response?.data?.error || "Could not save apartment."); }
    finally { setSubmitting(false); }
  };
  if (loading) return <Spinner label="Loading apartments..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">PROPERTY MANAGEMENT</p><h1>Apartments</h1><p>Manage apartment units and floors.</p></div><button className="button button-primary" onClick={openCreate}><span>+</span> Add apartment</button></div>
      <Alert type="success">{message}</Alert><Alert>{error}</Alert>
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search unit number..." /><select className="filter-select" value={floorFilter} onChange={(event) => setFloorFilter(event.target.value)}><option value="all">All floors</option>{floors.map((floor) => <option key={floor} value={floor}>Floor {floor}</option>)}</select></div>
      {filtered.length === 0 ? <EmptyState title="No apartments found" text="Add an apartment or adjust your filters." /> : (
        <div className="card table-wrap"><table><thead><tr><th>Unit number</th><th>Floor</th><th className="align-right">Actions</th></tr></thead><tbody>{filtered.map((apartment) => <tr key={apartment.id}><td><strong>{apartment.unit_number}</strong></td><td>Floor {apartment.floor}</td><td><div className="table-actions"><button className="button button-secondary button-small" onClick={() => openEdit(apartment)}>Edit</button></div></td></tr>)}</tbody></table></div>
      )}
      <Modal open={Boolean(editing)} title={editing === "create" ? "Add apartment" : "Edit apartment"} onClose={() => setEditing(null)} footer={<><button className="button button-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="button button-primary" form="apartment-form" type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save apartment"}</button></>}>
        <form id="apartment-form" onSubmit={submit}>
          <div className="field"><label htmlFor="unit">Unit number</label><input id="unit" value={form.unit_number} onChange={(event) => setForm({ ...form, unit_number: event.target.value })} placeholder="e.g. 2A" /></div>
          <div className="field"><label htmlFor="floor">Floor</label><input id="floor" type="number" value={form.floor} onChange={(event) => setForm({ ...form, floor: event.target.value })} placeholder="e.g. 2" /></div>
        </form>
      </Modal>
    </div>
  );
}
