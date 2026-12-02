import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { Alert, Badge, EmptyState, Modal, SearchInput, Spinner } from "../components/UI.jsx";

export default function AdminSubscriptions() {
  const [apartments, setApartments] = useState([]);
  const [publications, setPublications] = useState([]);
  const [selectedApartment, setSelectedApartment] = useState("");
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [publicationId, setPublicationId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [cancelId, setCancelId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/apartments"), api.get("/publications")])
      .then(([apartmentsResponse, publicationsResponse]) => { setApartments(apartmentsResponse.data); setPublications(publicationsResponse.data); })
      .catch((requestError) => setError(requestError.response?.data?.error || "Could not load subscription data."))
      .finally(() => setLoading(false));
  }, []);

  const selected = useMemo(() => apartments.find((item) => String(item.id) === String(selectedApartment)), [apartments, selectedApartment]);
  const loadSubscriptions = async (apartmentId) => {
    if (!apartmentId) { setSubscriptions([]); return; }
    setLoadingSubs(true); setError("");
    try { const response = await api.get(`/apartments/${apartmentId}/subscriptions`); setSubscriptions(response.data); }
    catch (requestError) { setError(requestError.response?.data?.error || "Could not load subscriptions."); }
    finally { setLoadingSubs(false); }
  };
  const chooseApartment = (event) => { const id = event.target.value; setSelectedApartment(id); setMessage(""); loadSubscriptions(id); };
  const addSubscription = async (event) => {
    event.preventDefault();
    if (!selectedApartment || !publicationId || !startDate) { setError("Apartment, publication, and start date are required."); return; }
    setSubmitting(true); setError("");
    try {
      await api.post("/subscriptions", { apartment_id: Number(selectedApartment), publication_id: Number(publicationId), start_date: startDate });
      setMessage("Subscription added successfully."); setAddOpen(false); setPublicationId(""); await loadSubscriptions(selectedApartment);
    } catch (requestError) { setError(requestError.response?.data?.error || "Could not add subscription."); }
    finally { setSubmitting(false); }
  };
  const cancelSubscription = async () => {
    setSubmitting(true); setError("");
    try { await api.patch(`/subscriptions/${cancelId}/cancel`); setMessage("Subscription cancelled successfully."); setCancelId(null); await loadSubscriptions(selectedApartment); }
    catch (requestError) { setError(requestError.response?.data?.error || "Could not cancel subscription."); }
    finally { setSubmitting(false); }
  };
  const filtered = subscriptions.filter((item) => `${item.name} ${item.type}`.toLowerCase().includes(search.toLowerCase()));
  if (loading) return <Spinner label="Loading subscriptions..." />;
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">SUBSCRIPTION MANAGEMENT</p><h1>Subscriptions</h1><p>View and manage subscriptions by apartment.</p></div>{selected && <button className="button button-primary" onClick={() => setAddOpen(true)}><span>+</span> Add subscription</button>}</div>
      <Alert type="success">{message}</Alert><Alert>{error}</Alert>
      <div className="toolbar">
        <select className="filter-select filter-wide" value={selectedApartment} onChange={chooseApartment}><option value="">Select an apartment</option>{apartments.map((apartment) => <option key={apartment.id} value={apartment.id}>Apartment {apartment.unit_number} - Floor {apartment.floor}</option>)}</select>
        {selectedApartment && <SearchInput value={search} onChange={setSearch} placeholder="Search subscriptions..." />}
      </div>
      {!selectedApartment ? <EmptyState title="Select an apartment" text="Choose an apartment to view its active subscriptions." /> : loadingSubs ? <Spinner label="Loading subscriptions..." /> : filtered.length === 0 ? <EmptyState title="No active subscriptions" text={`Apartment ${selected.unit_number} has no active publications.`} /> : (
        <div className="card table-wrap"><table><thead><tr><th>Publication</th><th>Type</th><th>Monthly price</th><th>Status</th><th className="align-right">Actions</th></tr></thead><tbody>{filtered.map((subscription) => <tr key={subscription.id}><td><strong>{subscription.name}</strong></td><td>{subscription.type}</td><td>₹{Number(subscription.price_monthly).toFixed(2)}</td><td><Badge tone="success">Active</Badge></td><td><div className="table-actions"><button className="button button-danger-ghost button-small" onClick={() => setCancelId(subscription.id)}>Cancel</button></div></td></tr>)}</tbody></table></div>
      )}
      <Modal open={addOpen} title="Add subscription" onClose={() => setAddOpen(false)} footer={<><button className="button button-secondary" onClick={() => setAddOpen(false)}>Cancel</button><button className="button button-primary" form="add-subscription-form" type="submit" disabled={submitting}>{submitting ? "Adding..." : "Add subscription"}</button></>}>
        <form id="add-subscription-form" onSubmit={addSubscription}>
          <div className="field"><label>Apartment</label><input value={selected ? `Apartment ${selected.unit_number} - Floor ${selected.floor}` : ""} disabled /></div>
          <div className="field"><label htmlFor="publication">Publication</label><select id="publication" value={publicationId} onChange={(event) => setPublicationId(event.target.value)}><option value="">Choose publication</option>{publications.filter((publication) => publication.is_active).map((publication) => <option key={publication.id} value={publication.id}>{publication.name} - ₹{Number(publication.price_monthly).toFixed(2)}</option>)}</select></div>
          <div className="field"><label htmlFor="start-date">Start date</label><input id="start-date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></div>
        </form>
      </Modal>
      <Modal open={Boolean(cancelId)} title="Cancel subscription?" onClose={() => setCancelId(null)} footer={<><button className="button button-secondary" onClick={() => setCancelId(null)}>Keep subscription</button><button className="button button-danger" onClick={cancelSubscription} disabled={submitting}>{submitting ? "Cancelling..." : "Cancel subscription"}</button></>}><p>This will deactivate the selected publication for this apartment.</p></Modal>
    </div>
  );
}
