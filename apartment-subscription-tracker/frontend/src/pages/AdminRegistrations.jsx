import { useEffect, useState } from "react";
import api from "../services/api";
import { Alert, Badge, EmptyState, Modal, Spinner } from "../components/UI.jsx";

export default function AdminRegistrations() {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(null);

  const fetchRegistrations = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/registrations/pending");
      setRegistrations(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not load pending registrations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRegistrations(); }, []);

  const handleDecision = async () => {
    if (!confirm) return;
    setProcessingId(confirm.id);
    setError("");
    setMessage("");
    try {
      await api.patch(`/admin/registrations/${confirm.id}/${confirm.decision}`);
      setMessage(confirm.decision === "approve" ? "Resident registration approved." : "Resident registration rejected.");
      setConfirm(null);
      await fetchRegistrations();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not update this registration.");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">ACCOUNT ADMINISTRATION</p><h1>Registrations</h1><p>Review and approve new resident accounts.</p></div></div>
      <Alert type="success">{message}</Alert>
      <Alert>{error}</Alert>
      {loading ? <Spinner label="Loading registrations..." /> : registrations.length === 0 ? (
        <EmptyState title="No pending registrations" text="New resident requests will appear here." />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table><thead><tr><th>Email</th><th>Apartment</th><th>Floor</th><th>Status</th><th className="align-right">Actions</th></tr></thead>
              <tbody>{registrations.map((registration) => (
                <tr key={registration.id}>
                  <td><strong>{registration.email}</strong></td>
                  <td>{registration.unit_number}</td><td>{registration.floor}</td>
                  <td><Badge tone="warning">Pending</Badge></td>
                  <td><div className="table-actions">
                    <button className="button button-primary button-small" disabled={processingId !== null} onClick={() => setConfirm({ ...registration, decision: "approve" })}>Approve</button>
                    <button className="button button-danger-ghost button-small" disabled={processingId !== null} onClick={() => setConfirm({ ...registration, decision: "reject" })}>Reject</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
      <Modal open={Boolean(confirm)} title={`${confirm?.decision === "approve" ? "Approve" : "Reject"} registration?`} onClose={() => setConfirm(null)}
        footer={<><button className="button button-secondary" onClick={() => setConfirm(null)}>Cancel</button><button className={`button ${confirm?.decision === "reject" ? "button-danger" : "button-primary"}`} onClick={handleDecision} disabled={processingId !== null}>{processingId ? "Processing..." : confirm?.decision === "approve" ? "Approve" : "Reject"}</button></>}
      >
        <p>{confirm?.email} will be {confirm?.decision === "approve" ? "granted access" : "marked as rejected"}.</p>
      </Modal>
    </div>
  );
}
