import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import StudentDashboard from "./pages/StudentDashboard";
import FacultyDashboard from "./pages/FacultyDashboard";
import InchargeDashboard from "./pages/InchargeDashboard";

export default function App() {
  const [role, setRole] = useState(() => localStorage.getItem("authRole"));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("authUser");
    return saved ? JSON.parse(saved) : null;
  });

  const handleLoginSuccess = (newRole, newUser) => {
    setRole(newRole);
    setUser(newUser);
  };

  const handleLogout = () => {
    localStorage.removeItem("authRole");
    localStorage.removeItem("authUser");
    setRole(null);
    setUser(null);
  };

  return (
    <BrowserRouter>
      {user && (
        <header style={{ display: "flex", justifyContent: "space-between", padding: "12px 24px", background: "#f3f4f6", borderBottom: "1px solid #ddd" }}>
          <span>
            Logged in as <strong>{user.name}</strong> ({role.toUpperCase()})
          </span>
          <button onClick={handleLogout} style={{ cursor: "pointer" }}>Logout</button>
        </header>
      )}

      <Routes>
        <Route path="/" element={<Login onLoginSuccess={handleLoginSuccess} />} />
        <Route
          path="/student"
          element={role === "student" && user ? <StudentDashboard user={user} /> : <Navigate to="/" />}
        />
        <Route
          path="/faculty"
          element={role === "faculty" && user ? <FacultyDashboard user={user} /> : <Navigate to="/" />}
        />
        <Route
          path="/incharge"
          element={role === "incharge" && user ? <InchargeDashboard user={user} /> : <Navigate to="/" />}
        />
      </Routes>
    </BrowserRouter>
  );
}