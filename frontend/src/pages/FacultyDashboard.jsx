import { useEffect, useState, useCallback } from "react";

const API_BASE = "http://localhost:5000";

export default function FacultyDashboard({ user }) {
  const facultyId = user.faculty_id;

  const [courses, setCourses] = useState([]);
  const [selectedOfferingId, setSelectedOfferingId] = useState("");
  const [mappings, setMappings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // CSV Upload Form State
  const [roundName, setRoundName] = useState("IA-1");
  const [tutorCutoff, setTutorCutoff] = useState("20");
  const [tuteeCutoff, setTuteeCutoff] = useState("15");
  const [marksFile, setMarksFile] = useState(null);
  const [generating, setGenerating] = useState(false);

  // Inline Draft Edit State: { mapping_id, tutor_usn, tutee_usn }
  const [editingDraft, setEditingDraft] = useState(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/faculty/${facultyId}/courses`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load courses");

      setCourses(data);
      if (data.length > 0) {
        setSelectedOfferingId((prev) => prev || String(data[0].offering_id));
      }
    } catch (err) {
      setError(err.message || "Could not load faculty courses");
    } finally {
      setLoading(false);
    }
  }, [facultyId]);

  const loadOfferingMappings = useCallback(async (offeringId) => {
    if (!offeringId) return;
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/offerings/${offeringId}/mappings`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load mappings");
      setMappings(data);
    } catch (err) {
      setError(err.message || "Error loading course mappings");
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    if (selectedOfferingId) {
      loadOfferingMappings(selectedOfferingId);
    }
  }, [selectedOfferingId, loadOfferingMappings]);

  const handleGenerateMappings = async (e) => {
    e.preventDefault();
    if (!marksFile) {
      setError("Please select a CSV file containing USN and Marks columns.");
      return;
    }

    setGenerating(true);
    setMessage("");
    setError("");

    try {
      const formData = new FormData();
      formData.append("marksFile", marksFile); // Matches csvUpload.single("marksFile") in server.js
      formData.append("offering_id", selectedOfferingId);
      formData.append("round_name", roundName);
      formData.append("tutor_cutoff", tutorCutoff);
      formData.append("tutee_cutoff", tuteeCutoff);

      const res = await fetch(`${API_BASE}/api/mappings/generate`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to generate draft mappings");
        return;
      }

      setMarksFile(null);
      setMessage(`Generated ${data.draftMappings?.length || 0} draft mappings for ${roundName}.`);
      await loadOfferingMappings(selectedOfferingId);
    } catch {
      setError("Failed to upload CSV. Check backend server.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraftEdit = async (e) => {
    e.preventDefault();
    if (!editingDraft) return;
    setMessage("");
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/mappings/${editingDraft.mapping_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tutor_usn: editingDraft.tutor_usn,
          tutee_usn: editingDraft.tutee_usn,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update draft pair");
        return;
      }

      setEditingDraft(null);
      setMessage("Draft pair updated.");
      await loadOfferingMappings(selectedOfferingId);
    } catch {
      setError("Error saving draft edit.");
    }
  };

  const handleFinalizeRound = async () => {
    setMessage("");
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/mappings/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offering_id: Number(selectedOfferingId),
          round_name: roundName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to finalize mappings");
        return;
      }

      setMessage(`Finalized ${data.count} mapping(s) for ${roundName}. Students can now view them.`);
      await loadOfferingMappings(selectedOfferingId);
    } catch {
      setError("Error finalizing mappings.");
    }
  };

  if (loading) {
    return <div style={{ padding: "24px" }}>Loading faculty dashboard...</div>;
  }

  return (
    <div style={{ maxWidth: "1000px", margin: "24px auto", padding: "0 16px", fontFamily: "sans-serif" }}>
      <h2>Faculty Peer Tutoring Dashboard</h2>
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

      {/* 1. Select Course Offering */}
      <section style={{ marginBottom: "24px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
        <label style={{ fontWeight: "bold", display: "block", marginBottom: "8px" }}>
          Select Course & Section
        </label>
        {courses.length === 0 ? (
          <p style={{ color: "#666" }}>No courses assigned to your faculty ID.</p>
        ) : (
          <select
            value={selectedOfferingId}
            onChange={(e) => setSelectedOfferingId(e.target.value)}
            style={{ width: "100%", maxWidth: "480px", padding: "8px" }}
          >
            {courses.map((c) => (
              <option key={c.offering_id} value={c.offering_id}>
                Sem {c.sem} | Sec {c.section} — {c.course_code}: {c.course_name}
              </option>
            ))}
          </select>
        )}
      </section>

      {/* 2. Upload CSV Marks -> Generate Draft Mappings */}
      {selectedOfferingId && (
        <section style={{ marginBottom: "24px", padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
          <h3>Generate Tutor-Tutee Pairs from Marks CSV</h3>
          <p style={{ fontSize: "13px", color: "#555" }}>
            File (.csv, .xlsx, .xls) must include columns <code>USN</code> and <code>Marks</code>. Marks are processed in memory and not stored permanently.
          </p>

          <form onSubmit={handleGenerateMappings} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", alignItems: "end" }}>
            <div>
              <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Marks File (CSV / Excel)</label>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => setMarksFile(e.target.files?.[0] || null)}
                required
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Tutor Cutoff (&ge; Marks)</label>
              <input  
                type="number"
                value={tutorCutoff}
                onChange={(e) => setTutorCutoff(e.target.value)}
                required
                style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Tutee Cutoff (&lt; Marks)</label>
              <input
                type="number"
                value={tuteeCutoff}
                onChange={(e) => setTuteeCutoff(e.target.value)}
                required
                style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>Marks CSV File</label>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setMarksFile(e.target.files?.[0] || null)}
                required
              />
            </div>

            <button
              type="submit"
              disabled={generating}
              style={{ padding: "9px 14px", background: "#1d4ed8", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
            >
              {generating ? "Generating..." : "Upload & Generate Draft"}
            </button>
          </form>
        </section>
      )}

      {/* 3. Review, Edit Drafts, Finalize & Inspect Session Photos */}
      {selectedOfferingId && (
        <section style={{ padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
            <h3 style={{ margin: 0 }}>Mappings & Session Proofs</h3>
            <button
              type="button"
              onClick={handleFinalizeRound}
              style={{ padding: "8px 14px", background: "#15803d", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
            >
              Finalize All "{roundName}" Drafts
            </button>
          </div>

          {mappings.length === 0 ? (
            <p style={{ color: "#666" }}>No mappings created for this course offering yet.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
              <thead>
                <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Round</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Tutor</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Tutee</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Status</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Sessions & Photos</th>
                  <th style={{ padding: "8px", borderBottom: "1px solid #ddd" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {mappings.map((m) => {
                  const isEditing = editingDraft?.mapping_id === m.mapping_id;
                  return (
                    <tr key={m.mapping_id}>
                      <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>{m.round_name}</td>
                      <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                        {isEditing ? (
                          <input
                            type="text"
                            value={editingDraft.tutor_usn}
                            onChange={(e) => setEditingDraft({ ...editingDraft, tutor_usn: e.target.value })}
                            style={{ width: "110px", padding: "4px" }}
                          />
                        ) : (
                          `${m.tutor_name} (${m.tutor_usn})`
                        )}
                      </td>
                      <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                        {isEditing ? (
                          <input
                            type="text"
                            value={editingDraft.tutee_usn}
                            onChange={(e) => setEditingDraft({ ...editingDraft, tutee_usn: e.target.value })}
                            style={{ width: "110px", padding: "4px" }}
                          />
                        ) : (
                          `${m.tutee_name} (${m.tutee_usn})`
                        )}
                      </td>
                      <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            background: m.status === "Finalized" ? "#dcfce7" : "#fef3c7",
                            color: m.status === "Finalized" ? "#166534" : "#92400e",
                          }}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                        {m.sessions.length === 0 ? (
                          <span style={{ color: "#888" }}>None</span>
                        ) : (
                          m.sessions.map((s) => (
                            <div key={s.session_id} style={{ marginBottom: "4px" }}>
                              {String(s.session_date).slice(0, 10)} ({s.status}){" "}
                              {s.photo_url && (
                                <a href={`${API_BASE}${s.photo_url}`} target="_blank" rel="noreferrer">
                                  View Photo
                                </a>
                              )}
                            </div>
                          ))
                        )}
                      </td>
                      <td style={{ padding: "8px", borderBottom: "1px solid #eee" }}>
                        {m.status === "Draft" ? (
                          isEditing ? (
                            <div style={{ display: "flex", gap: "6px" }}>
                              <button type="button" onClick={handleSaveDraftEdit}>Save</button>
                              <button type="button" onClick={() => setEditingDraft(null)}>Cancel</button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingDraft({
                                  mapping_id: m.mapping_id,
                                  tutor_usn: m.tutor_usn,
                                  tutee_usn: m.tutee_usn,
                                })
                              }
                            >
                              Edit Pair
                            </button>
                          )
                        ) : (
                          <span style={{ color: "#888", fontSize: "12px" }}>Locked</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}