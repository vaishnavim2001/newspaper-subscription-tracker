import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

function AdminRegistrations() {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load pending registrations when the page first opens.
  useEffect(() => {
    let isActive = true;

    api
      .get("/admin/registrations/pending")
      .then((response) => {
        if (isActive) {
          setRegistrations(response.data);
        }
      })
      .catch((error) => {
        if (isActive) {
          setError(
            error.response?.data?.error ||
              "Could not load pending registrations.",
          );
        }
      })
      .finally(() => {
        if (isActive) {
          setLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  // Reload the list after an administrator makes a decision.
  const fetchRegistrations = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/admin/registrations/pending");
      setRegistrations(response.data);
    } catch (error) {
      setError(
        error.response?.data?.error ||
          "Could not load pending registrations.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (registrationId, decision) => {
    setProcessingId(registrationId);
    setError("");
    setMessage("");

    try {
      await api.patch(
        `/admin/registrations/${registrationId}/${decision}`,
      );

      setMessage(
        decision === "approve"
          ? "Resident registration approved successfully."
          : "Resident registration rejected successfully.",
      );

      await fetchRegistrations();
    } catch (error) {
      setError(
        error.response?.data?.error ||
          "Could not update this registration.",
      );
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <main className="admin-registrations">
      <h1>Apartment Subscription Tracker</h1>

      <p>
        <Link to="/">Back to Dashboard</Link>
      </p>

      <h2>Pending Resident Registrations</h2>

      <p>Review new resident accounts before granting access.</p>

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}

      {loading ? (
        <p>Loading registrations...</p>
      ) : registrations.length === 0 ? (
        <p>There are no pending registrations.</p>
      ) : (
        <div className="registration-list">
          {registrations.map((registration) => (
            <article
              className="registration-card"
              key={registration.id}
            >
              <div>
                <h3>{registration.email}</h3>
                <p>Apartment: {registration.unit_number}</p>
                <p>Floor: {registration.floor}</p>
              </div>

              <div className="registration-actions">
                <button
                  type="button"
                  onClick={() =>
                    handleDecision(registration.id, "approve")
                  }
                  disabled={processingId !== null}
                >
                  {processingId === registration.id
                    ? "Processing..."
                    : "Approve"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleDecision(registration.id, "reject")
                  }
                  disabled={processingId !== null}
                >
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

export default AdminRegistrations;
