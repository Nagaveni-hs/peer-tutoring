import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function Login({ onLoginSuccess }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Login failed");
        setLoading(false);
        return;
      }

      localStorage.setItem("authRole", data.role);
      localStorage.setItem("authUser", JSON.stringify(data.user));
      onLoginSuccess(data.role, data.user);

      if (data.role === "student") navigate("/student");
      else if (data.role === "faculty") navigate("/faculty");
      else if (data.role === "incharge") navigate("/incharge");
    } catch (err) {
      setError("Cannot reach server. Make sure backend is running on port 5000.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: "400px", margin: "80px auto", padding: "24px", border: "1px solid #ddd", borderRadius: "8px" }}>
      <h2>Peer Tutoring Portal Login</h2>
      <p style={{ color: "#555", fontSize: "14px" }}>
        Sign in with your USN, Employee Code, or College Email
      </p>

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: "14px" }}>
          <label style={{ display: "block", marginBottom: "4px" }}>USN / Emp Code / Email</label>
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="e.g. 4VV24CI001 or EMP201"
            required
            style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
          />
        </div>

        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", marginBottom: "4px" }}>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            required
            style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
          />
        </div>

        {error && (
          <div style={{ color: "#b91c1c", background: "#fee2e2", padding: "8px", borderRadius: "4px", marginBottom: "12px", fontSize: "14px" }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{ width: "100%", padding: "10px", background: "#1d4ed8", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
        >
          {loading ? "Signing in..." : "Login"}
        </button>
      </form>

      <div style={{ marginTop: "20px", fontSize: "12px", color: "#666", borderTop: "1px solid #eee", paddingTop: "12px" }}>
        <strong>Seeded Test Accounts:</strong>
        <div>Student: <code>4VV24CI001</code> / <code>hash_stu_01</code></div>
        <div>Faculty: <code>EMP201</code> / <code>hash_fac_01</code></div>
        <div>In-Charge: <code>EMP210</code> / <code>hash_fac_10</code></div>
      </div>
    </div>
  );
}