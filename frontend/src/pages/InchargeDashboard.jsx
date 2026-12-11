import { useEffect, useState, useCallback } from "react";

const API_BASE = "http://localhost:5000";

export default function InchargeDashboard({ user }) {
  const [offerings, setOfferings] = useState([]);
  const [selectedOfferingId, setSelectedOfferingId] = useState("");
  const [ratePerSession, setRatePerSession] = useState(100);
  const [mappings, setMappings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectedOffering = offerings.find(
    (o) => String(o.offering_id) === String(selectedOfferingId)
  );

  const loadOfferings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/offerings`);
      if (!res.ok) throw new Error("Failed to load course offerings");
      const data = await res.json();
      setOfferings(data);
      if (data.length > 0) {
        setSelectedOfferingId((prev) => prev || String(data[0].offering_id));
      }
    } catch (err) {
      setError(err.message || "Could not load offerings");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOfferingDetails = useCallback(async (offeringId) => {
    if (!offeringId) return;
    setError("");
    try {
      const [mapRes, payRes] = await Promise.all([
        fetch(`${API_BASE}/api/offerings/${offeringId}/mappings`),
        fetch(`${API_BASE}/api/payments?offering_id=${offeringId}`),
      ]);

      if (mapRes.ok) {
        const mapData = await mapRes.json();
        setMappings(mapData);
      } else {
        setMappings([]);
      }

      if (payRes.ok) {
        const payData = await payRes.json();
        setPayments(payData);
      } else {
        setPayments([]);
      }
    } catch (err) {
      setError(err.message || "Failed to load offering details");
    }
  }, []);

  useEffect(() => {
    loadOfferings();
  }, [loadOfferings]);

  useEffect(() => {
    if (selectedOfferingId) {
      loadOfferingDetails(selectedOfferingId);
    }
  }, [selectedOfferingId, loadOfferingDetails]);

  const handleSyncPayments = async () => {
    if (!selectedOffering) {
      setError("Please select a course offering first.");
      return;
    }
    setSyncing(true);
    setMessage("");
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/incharge/payments/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sem: Number(selectedOffering.sem),
          rate_per_session: Number(ratePerSession),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to sync tutor payments");
        return;
      }
      setMessage(
        data.message ||
          `Synced ${data.payments?.length || 0} tutor payment record(s) for Semester ${selectedOffering.sem}.`
      );
      await loadOfferingDetails(selectedOfferingId);
    } catch (err) {
      console.error("Sync tutor payments error:", err);
      setError("Error syncing tutor payments.");
    } finally {
      setSyncing(false);
    }
  };

  const handleUpdatePaymentStatus = async (paymentId, paymentMade) => {
    setMessage("");
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/incharge/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_made: Boolean(paymentMade) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update payment status");
        return;
      }
      setMessage(`Payment #${paymentId} marked as ${paymentMade ? "Paid" : "Unpaid"}.`);
      await loadOfferingDetails(selectedOfferingId);
    } catch (err) {
      console.error("Update payment status error:", err);
      setError("Error updating payment status.");
    }
  };

  if (loading) {
    return <div style={{ padding: "24px" }}>Loading department in-charge dashboard...</div>;
  }

  return (
    <div style={{ maxWidth: "1050px", margin: "24px auto", padding: "0 16px", fontFamily: "sans-serif" }}>
      <h2>Department Peer Tutoring In-Charge Dashboard</h2>
      <p style={{ color: "#555" }}>
        <strong>{user.name}</strong> ({user.emp_code}) — {user.dept}
      </p>

      {message && (
        <div style={{ background: "#dcfce7", color: "#166534", padding: "10px 14px", borderRadius: "6px", marginBottom: "16px" }}>
          {message}
        </div>
      )}
      {error && (
        <div style={{ background: "#fee2e2", color: "#991b1b", padding: "10px 14px", borderRadius: "6px", marginBottom: "16px" }}>
          {error}
        </div>
      )}

      {/* Course Selector */}
      <section style={{ marginBottom: "24px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
        <label style={{ fontWeight: "bold", display: "block", marginBottom: "8px" }}>
          Select Course Offering
        </label>
        {offerings.length === 0 ? (
          <p style={{ color: "#666" }}>No course offerings found.</p>
        ) : (
          <select
            value={selectedOfferingId}
            onChange={(e) => setSelectedOfferingId(e.target.value)}
            style={{ width: "100%", maxWidth: "520px", padding: "8px" }}
          >
            {offerings.map((o) => (
              <option key={o.offering_id} value={o.offering_id}>
                Sem {o.sem} | Sec {o.section} — {o.course_code}: {o.course_name} ({o.faculty_name || "Faculty"})
              </option>
            ))}
          </select>
        )}
      </section>

      {/* Mappings & Session Proofs */}
      {selectedOfferingId && (
        <section style={{ marginBottom: "24px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
          <h3>Tutor-Tutee Mappings & Session Proofs</h3>
          {mappings.length === 0 ? (
            <p style={{ color: "#666" }}>No mappings for this offering yet.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
              <thead>
                <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Round</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Tutor</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Tutee</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Status</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Sessions & Proof</th>
                </tr>
              </thead>
              <tbody>
                {mappings.map((m) => (
                  <tr key={m.mapping_id}>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>{m.round_name}</td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                      {m.tutor_name} ({m.tutor_usn})
                    </td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                      {m.tutee_name} ({m.tutee_usn})
                    </td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>{m.status}</td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                      {m.sessions.length === 0 ? (
                        <span style={{ color: "#888" }}>No sessions</span>
                      ) : (
                        m.sessions.map((s) => (
                          <div key={s.session_id} style={{ marginBottom: "4px" }}>
                            {String(s.session_date).slice(0, 10)} — {s.status}{" "}
                            {s.photo_url && (
                              <a href={`${API_BASE}${s.photo_url}`} target="_blank" rel="noreferrer">
                                View Proof
                              </a>
                            )}
                          </div>
                        ))
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Tutor Payments */}
      {selectedOfferingId && (
        <section style={{ padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
            <h3 style={{ margin: 0 }}>Tutor Payments {selectedOffering ? `(Sem ${selectedOffering.sem})` : ""}</h3>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <label style={{ fontSize: "14px" }}>
                Rate/Session:{" "}
                <input
                  type="number"
                  min="0"
                  value={ratePerSession}
                  onChange={(e) => setRatePerSession(e.target.value)}
                  style={{ width: "80px", padding: "6px" }}
                />
              </label>
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncPayments}
                style={{ padding: "8px 14px", background: "#1d4ed8", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
              >
                {syncing ? "Syncing..." : "Sync Payments from Completed Sessions"}
              </button>
            </div>
          </div>

          {payments.length === 0 ? (
            <p style={{ color: "#666" }}>No payment records for this offering yet.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
              <thead>
                <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Payment ID</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Tutor USN</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Sessions</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Amount</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Status</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.payment_id}>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>{p.payment_id}</td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>{p.tutor_usn}</td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>{p.total_sessions_taken ?? 0}</td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>{p.amount ?? 0}</td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                      {p.payment_made ? "Paid" : "Unpaid"}
                    </td>
                    <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                      {!p.payment_made && (
                        <button
                          type="button"
                          onClick={() => handleUpdatePaymentStatus(p.payment_id, true)}
                          style={{ padding: "4px 10px", background: "#15803d", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
                        >
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}