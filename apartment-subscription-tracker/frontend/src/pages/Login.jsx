import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth.js";
import api from "../services/api";

function Login() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [apartmentId, setApartmentId] = useState("");
  const [apartments, setApartments] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingApartments, setLoadingApartments] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const showRegistrationForm = async () => {
    setMode("register");
    setError("");
    setSuccess("");

    if (apartments.length > 0) {
      return;
    }

    setLoadingApartments(true);

    try {
      const response = await api.get("/public/apartments");
      setApartments(response.data);
    } catch (error) {
      setError(
        error.response?.data?.error ||
          "Could not load apartments. Please try again.",
      );
    } finally {
      setLoadingApartments(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (mode === "login") {
        await login(email, password);
        navigate("/");
      } else {
        const response = await api.post("/auth/register", {
          email,
          password,
          apartment_id: Number(apartmentId),
        });

        setSuccess(response.data.message);
        setEmail("");
        setPassword("");
        setApartmentId("");
        setMode("login");
      }
    } catch (error) {
      setError(
        error.response?.data?.error ||
          (mode === "login"
            ? "Login failed. Please check your credentials."
            : "Registration failed. Please try again."),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <h1>Apartment Subscription Tracker</h1>

      <h2>
        {mode === "login" ? "Login" : "Create Resident Account"}
      </h2>

      {success && <p role="status">{success}</p>}
      {error && <p role="alert">{error}</p>}

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
          />
        </div>

        {mode === "register" && (
          <div>
            <label htmlFor="apartment">Select Apartment</label>

            {loadingApartments ? (
              <p>Loading apartments...</p>
            ) : (
              <>
                <select
                  id="apartment"
                  value={apartmentId}
                  onChange={(event) =>
                    setApartmentId(event.target.value)
                  }
                  required
                >
                  <option value="">Choose your apartment</option>

                  {apartments.map((apartment) => (
                    <option key={apartment.id} value={apartment.id}>
                      Apartment {apartment.unit_number} - Floor{" "}
                      {apartment.floor}
                    </option>
                  ))}
                </select>

                {apartments.length === 0 && (
                  <button
                    type="button"
                    onClick={showRegistrationForm}
                  >
                    Retry loading apartments
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={
            loading ||
            (mode === "register" &&
              (loadingApartments || apartments.length === 0))
          }
        >
          {loading
            ? mode === "login"
              ? "Logging in..."
              : "Submitting..."
            : mode === "login"
              ? "Log in"
              : "Submit Registration"}
        </button>
      </form>

      {mode === "login" ? (
        <p>
          Don't have an account?{" "}
          <button type="button" onClick={showRegistrationForm}>
            Create Resident Account
          </button>
        </p>
      ) : (
        <p>
          Already have an account?{" "}
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
              setSuccess("");
            }}
          >
            Log in
          </button>
        </p>
      )}
    </main>
  );
}

export default Login;
