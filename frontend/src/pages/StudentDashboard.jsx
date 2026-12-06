import { useEffect, useState, useCallback } from "react";

const API_BASE = "http://localhost:5000";

export default function StudentDashboard({ user }) {
  const usn = user.usn;

  const [mappings, setMappings] = useState([]);
  const [scheduledSessions, setScheduledSessions] = useState([]);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // New session form state
  const [mappingId, setMappingId] = useState("");
  const [sessionDate, setSessionDate] = useState("");
  const [sessionTime, setSessionTime] = useState("");
  const [topicCovered, setTopicCovered] = useState("");

  // Photo upload state per sessionId: { [sessionId]: File }
  const [photoFiles, setPhotoFiles] = useState({});
  const [uploadingId, setUploadingId] = useState(null);

  // Bank details form state
  const [bankForm, setBankForm] = useState({
    account_holder_name: user.name || "",
    bank_name: "",
    account_number: "",
    ifsc_code: "",
  });
  const [bankSavedAt, setBankSavedAt] = useState(null);
  const [savingBank, setSavingBank] = useState(false);

  const loadDashboardAndBank = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashRes, bankRes] = await Promise.all([
        fetch(`${API_BASE}/api/student/${usn}/dashboard`),
        fetch(`${API_BASE}/api/student/${usn}/bank`),
      ]);

      const dashData = await dashRes.json();
      if (!dashRes.ok) {
        throw new Error(dashData.error || "Failed to load dashboard");
      }

      const finalList = dashData.finalizedMappings || [];
      setMappings(finalList);
      setScheduledSessions(dashData.scheduledSessions || []);
      setSessionHistory(dashData.sessionHistory || []);

      if (finalList.length > 0) {
        setMappingId((prev) => prev || String(finalList[0].mapping_id));
      }

      if (bankRes.ok) {
        const bankData = await bankRes.json();
        if (bankData) {
          setBankForm({
            account_holder_name: bankData.account_holder_name || "",
            bank_name: bankData.bank_name || "",
            account_number: bankData.account_number || "",
            ifsc_code: bankData.ifsc_code || "",
          });
          setBankSavedAt(bankData.updated_at || null);
        }
      }
    } catch (err) {
      setError(err.message || "Could not connect to backend");
    } finally {
      setLoading(false);
    }
  }, [usn]);

  useEffect(() => {
    loadDashboardAndBank();
  }, [loadDashboardAndBank]);

  const handleScheduleSession = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mapping_id: Number(mappingId),
          session_date: sessionDate,
          session_time: sessionTime || null,
          topic_covered: topicCovered || null,
          status: "Scheduled",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to schedule session");
        return;
      }

      setTopicCovered("");
      setSessionTime("");
      setMessage("Session scheduled successfully.");
      await loadDashboardAndBank();
    } catch {
      setError("Failed to schedule session. Check backend connection.");
    }
  };

  const handlePhotoUpload = async (sessionId) => {
    const file = photoFiles[sessionId];
    if (!file) {
      setError("Please choose an image file (JPG, PNG, or WEBP) first.");
      return;
    }

    setUploadingId(sessionId);
    setMessage("");
    setError("");

    try {
      const formData = new FormData();
      formData.append("photo", file); // Matches photoUpload.single("photo") in server.js

      const res = await fetch(`${API_BASE}/api/sessions/${sessionId}/photo`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Photo upload failed");
        return;
      }

      setPhotoFiles((prev) => {
        const next = { ...prev };
        delete next[sessionId];
        return next;
      });
      setMessage("Session photo uploaded and session marked Completed.");
      await loadDashboardAndBank();
    } catch {
      setError("Error uploading photo.");
    } finally {
      setUploadingId(null);
    }
  };

  const handleBankSave = async (e) => {
    e.preventDefault();
    setSavingBank(true);
    setMessage("");
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/student/${usn}/bank`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bankForm),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to save bank details");
        return;
      }

      setBankSavedAt(data.bankDetails?.updated_at || new Date().toISOString());
      setMessage("Bank details saved.");
    } catch {
      setError("Failed to save bank details.");
    } finally {
      setSavingBank(false);
    }
  };

  if (loading) {
    return <div style={{ padding: "24px" }}>Loading student dashboard for {usn}...</div>;
  }

  return (
    <div style={{ maxWidth: "960px", margin: "24px auto", padding: "0 16px", fontFamily: "sans-serif" }}>
      <h2>Student Dashboard</h2>
      <p style={{ color: "#555" }}>
        <strong>{user.name}</strong> ({user.usn}) — Sem {user.sem}, Section {user.section} | {user.dept}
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

      {/* 1. Finalized Tutor / Tutee Mappings */}
      <section style={{ marginBottom: "28px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
        <h3>Finalized Peer Mappings</h3>
        {mappings.length === 0 ? (
          <p style={{ color: "#666" }}>No finalized tutor/tutee mappings yet.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
            <thead>
              <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Course</th>
                <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Round</th>
                <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Your Role</th>
                <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Tutor</th>
                <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Tutee</th>
              </tr>
            </thead>
            <tbody>
              {mappings.map((m) => (
                <tr key={m.mapping_id}>
                  <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                    {m.course_code} — {m.course_name} (Sec {m.section})
                  </td>
                  <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>{m.round_name}</td>
                  <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                    <strong>{m.my_role}</strong>
                  </td>
                  <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                    {m.tutor_name} ({m.tutor_usn})
                  </td>
                  <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                    {m.tutee_name} ({m.tutee_usn})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* 2. Schedule a New Session */}
      <section style={{ marginBottom: "28px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
        <h3>Schedule a Tutoring Session</h3>
        {mappings.length === 0 ? (
          <p style={{ color: "#666" }}>Available once faculty finalizes your mapping.</p>
        ) : (
          <form onSubmit={handleScheduleSession} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px", alignItems: "end" }}>
            <div>
              <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Mapping / Course</label>
              <select
                value={mappingId}
                onChange={(e) => setMappingId(e.target.value)}
                required
                style={{ width: "100%", padding: "8px" }}
              >
                {mappings.map((m) => (
                  <option key={m.mapping_id} value={m.mapping_id}>
                    {m.course_code} ({m.my_role}: {m.my_role === "Tutor" ? m.tutee_usn : m.tutor_usn})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Date</label>
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
                style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Time (Optional)</label>
              <input
                type="time"
                value={sessionTime}
                onChange={(e) => setSessionTime(e.target.value)}
                style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Topic</label>
              <input
                type="text"
                value={topicCovered}
                onChange={(e) => setTopicCovered(e.target.value)}
                placeholder="e.g. Trees & Graph Traversal"
                style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
              />
            </div>

            <button type="submit" style={{ padding: "9px 14px", background: "#1d4ed8", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}>
              Add Session
            </button>
          </form>
        )}
      </section>

      {/* 3. Scheduled Sessions + Photo Proof Upload */}
      <section style={{ marginBottom: "28px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
        <h3>Scheduled Sessions (Upload Proof to Complete)</h3>
        {scheduledSessions.length === 0 ? (
          <p style={{ color: "#666" }}>No scheduled sessions right now.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {scheduledSessions.map((s) => (
              <div
                key={s.session_id}
                style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "12px", background: "#f9fafb", borderRadius: "6px" }}
              >
                <div>
                  <strong>{s.course_code}</strong> — {s.topic_covered || "Peer Tutoring Session"}
                  <div style={{ fontSize: "13px", color: "#555" }}>
                    Date: {String(s.session_date).slice(0, 10)} {s.session_time ? `| Time: ${s.session_time}` : ""}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                      setPhotoFiles((prev) => ({ ...prev, [s.session_id]: e.target.files?.[0] }))
                    }
                  />
                  <button
                    type="button"
                    disabled={uploadingId === s.session_id}
                    onClick={() => handlePhotoUpload(s.session_id)}
                    style={{ padding: "7px 12px", background: "#15803d", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
                  >
                    {uploadingId === s.session_id ? "Uploading..." : "Upload Photo"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Completed Session History */}
      <section style={{ marginBottom: "28px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
        <h3>Completed Session History</h3>
        {sessionHistory.length === 0 ? (
          <p style={{ color: "#666" }}>No completed sessions yet.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "14px" }}>
            {sessionHistory.map((s) => (
              <div key={s.session_id} style={{ border: "1px solid #e5e7eb", borderRadius: "6px", padding: "10px" }}>
                <div style={{ fontWeight: "bold" }}>{s.course_code} — {String(s.session_date).slice(0, 10)}</div>
                <div style={{ fontSize: "13px", color: "#4b5563", margin: "4px 0 8px" }}>
                  {s.topic_covered || "Session completed"}
                </div>
                {s.photo_url && (
                  <img
                    src={`${API_BASE}${s.photo_url}`}
                    alt={`Proof for ${s.course_code}`}
                    style={{ width: "100%", height: "140px", objectFit: "cover", borderRadius: "4px" }}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Bank Details Form */}
      <section style={{ marginBottom: "28px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
        <h3>Bank Details (For Tutor Honorarium)</h3>
        {bankSavedAt && (
          <p style={{ fontSize: "12px", color: "#555" }}>
            Last updated: {new Date(bankSavedAt).toLocaleString()}
          </p>
        )}
        <form onSubmit={handleBankSave} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", alignItems: "end" }}>
          <div>
            <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Account Holder Name</label>
            <input
              type="text"
              value={bankForm.account_holder_name}
              onChange={(e) => setBankForm({ ...bankForm, account_holder_name: e.target.value })}
              required
              style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Bank Name</label>
            <input
              type="text"
              value={bankForm.bank_name}
              onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })}
              required
              style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Account Number</label>
            <input
              type="text"
              value={bankForm.account_number}
              onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })}
              required
              style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>IFSC Code</label>
            <input
              type="text"
              value={bankForm.ifsc_code}
              onChange={(e) => setBankForm({ ...bankForm, ifsc_code: e.target.value })}
              required
              style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
            />
          </div>

          <button
            type="submit"
            disabled={savingBank}
            style={{ padding: "9px 14px", background: "#1d4ed8", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
          >
            {savingBank ? "Saving..." : "Save Bank Details"}
          </button>
        </form>
      </section>
    </div>
  );
}