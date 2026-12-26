import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/useAuth.js";
import { Alert, PasswordField, Spinner } from "../components/UI.jsx";

export default function Login({ initialMode = "login" }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [apartmentId, setApartmentId] = useState("");
  const [registrationRole, setRegistrationRole] = useState("resident");
  const [apartments, setApartments] = useState([]);
  const [apartmentsLoaded, setApartmentsLoaded] = useState(false);
  const [loadingApartments, setLoadingApartments] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const showRegistration = async () => {
    if (mode === "login") {
      setPassword("");
      setConfirmPassword("");
    }
    setMode("register");
    navigate("/register", { replace: true });
    setError("");
    setSuccess("");
    if (apartmentsLoaded) return;
    setLoadingApartments(true);
    try {
      const response = await api.get("/public/apartments");
      setApartments(response.data);
      setApartmentsLoaded(true);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not load apartments.");
    } finally {
      setLoadingApartments(false);
    }
  };

  const showLogin = () => {
    setPassword("");
    setConfirmPassword("");
    setMode("login");
    navigate("/login", { replace: true });
    setError("");
    setSuccess("");
  };

  const validate = () => {
    if (!email.trim()) return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
    if (!password) return "Password is required.";
    if (mode === "register" && password.length < 8) return "Password must be at least 8 characters.";
    if (mode === "register" && password !== confirmPassword) return "Passwords do not match.";
    if (mode === "register" && registrationRole === "resident" && !apartmentId) return "Select an apartment.";
    return "";
  };

  const isPendingApproval = error === "Your registration is awaiting admin approval.";

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      if (mode === "login") {
        const data = await login(email.trim(), password);
        navigate(data.user.role === "admin" ? "/admin" : data.user.role === "vendor" ? "/vendor" : "/resident", { replace: true });
      } else {
        const response = await api.post("/auth/register", {
          email: email.trim(),
          password,
          role: registrationRole,
          apartment_id: registrationRole === "resident" ? Number(apartmentId) : null,
        });
        setSuccess(response.data.message);
        setEmail("");
        setPassword("");
        setConfirmPassword("");
        setApartmentId("");
        setMode("login");
        navigate("/login", { replace: true });
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || (mode === "login" ? "Login failed." : "Registration failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-brand">
        <div className="auth-brand-content">
          <div className="brand-mark brand-mark-large">N</div>
          <h1>Apartment Subscription Tracker</h1>
          <p>Manage household publications, subscriptions, and monthly billing in one place.</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-heading">
            <p className="eyebrow">{mode === "login" ? "WELCOME BACK" : "NEW ACCOUNT"}</p>
            <h2>{mode === "login" ? "Sign in to your account" : "Create an account"}</h2>
          </div>
          <Alert type="success">{success}</Alert>
          <Alert>{error}</Alert>
          {isPendingApproval && (
            <p className="auth-switch">
              If you have already submitted a registration, please wait for administrator approval or contact your administrator. You do not need to register again.
            </p>
          )}
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" />
            </div>
            <PasswordField id="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" />
            {mode === "register" && (
              <>
                <PasswordField id="confirmPassword" label="Confirm password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" />
                <div className="field">
                  <label htmlFor="registration-role">Account type</label>
                  <select id="registration-role" value={registrationRole} onChange={(event) => setRegistrationRole(event.target.value)}>
                    <option value="resident">Resident</option>
                    <option value="vendor">Vendor</option>
                  </select>
                </div>
                {registrationRole === "resident" && (
                  <div className="field">
                    <label htmlFor="apartment">Apartment</label>
                    {loadingApartments ? <Spinner label="Loading apartments..." /> : (
                      <select id="apartment" value={apartmentId} onChange={(event) => setApartmentId(event.target.value)}>
                        <option value="">Choose your apartment</option>
                        {apartments.map((apartment) => (
                          <option key={apartment.id} value={apartment.id}>Apartment {apartment.unit_number} - Floor {apartment.floor}</option>
                        ))}
                      </select>
                    )}
                    {apartmentsLoaded && apartments.length === 0 && <button className="text-button" type="button" onClick={showRegistration}>Retry loading apartments</button>}
                  </div>
                )}
              </>
            )}
            <button className="button button-primary button-block" type="submit" disabled={loading}>
              {loading ? <><span className="spinner spinner-light" />{mode === "login" ? "Signing in..." : "Submitting..."}</> : mode === "login" ? "Sign in" : "Submit registration"}
            </button>
          </form>
          <p className="auth-switch">
            {mode === "login" ? "New to the app?" : "Already have an account?"}
            {mode === "login" ? <button type="button" onClick={showRegistration}>Create an account</button> : <button type="button" onClick={showLogin}>Sign in</button>}
          </p>
        </div>
      </section>
    </main>
  );
}
