import { useContext, useState } from "react";
import Navbar from "../components/Navbar";
import { AuthContext } from "../context/authContext";
import { apiFetch } from "../config/api";
import "./CreateAdmin.css";

const adminPasswordRegex =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/;

const CreateAdmin = () => {
  const { user, token } = useContext(AuthContext);

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!user || user.role !== "super_admin") {
    return (
      <div>
        <Navbar />
        <div className="page">
          <div className="container">
            <div className="card cardPad">
              <div className="alert alertError">Access denied. Super admin access is required.</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!adminPasswordRegex.test(form.password)) {
      setError("Temporary password must be 12+ chars and include upper, lower, number, and symbol.");
      return;
    }

    try {
      setLoading(true);

      const res = await apiFetch("/api/admin/admins", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to create admin.");

      setSuccess("Admin created. They must change their password on first login.");
      setForm({ name: "", email: "", password: "" });
    } catch (err) {
      setError(err.message || "Failed to create admin.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">Create admin</h1>
              <p className="pageSubtitle">Grant administrative access to a user.</p>
            </div>
          </div>

          <div className="createAdminLayout">
            <div className="createAdminCard card">
              <div className="createAdminPad">
                <div className="createAdminBanner" role="note">
                  Admins have full store access. Use a temporary password and ask them to change it
                  immediately after login.
                </div>

                {error && <div className="alert alertError">{error}</div>}
                {success && <div className="alert alertSuccess">{success}</div>}

                <form onSubmit={handleSubmit} className="createAdminForm">
                  <div className="createAdminField">
                    <label htmlFor="adminName">Name</label>
                    <input
                      id="adminName"
                      name="name"
                      type="text"
                      placeholder="Admin name"
                      value={form.name}
                      onChange={handleChange}
                      required
                      disabled={loading}
                    />
                  </div>

                  <div className="createAdminField">
                    <label htmlFor="adminEmail">Email</label>
                    <input
                      id="adminEmail"
                      name="email"
                      type="email"
                      placeholder="admin@example.com"
                      value={form.email}
                      onChange={handleChange}
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      disabled={loading}
                    />
                  </div>

                  <div className="createAdminField">
                    <label htmlFor="adminPassword">Temporary password</label>
                    <input
                      id="adminPassword"
                      name="password"
                      type="password"
                      placeholder="Minimum 12 characters"
                      value={form.password}
                      onChange={handleChange}
                      minLength={12}
                      required
                      disabled={loading}
                    />
                    <div className="helpText">
                      Use 12+ characters with upper, lower, number, and symbol. Share it securely.
                    </div>
                  </div>

                  <button type="submit" className="btn btnPrimary" disabled={loading}>
                    {loading ? "Creating..." : "Create admin"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateAdmin;
