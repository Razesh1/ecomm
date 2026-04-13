import { useCallback, useContext, useEffect, useState } from "react";
import Navbar from "./Navbar";
import { AuthContext } from "../context/authContext";
import styles from "./ManageUsers.module.css";
import { apiFetch } from "../config/api";

const ManageUsers = () => {
  const { user, token } = useContext(AuthContext);
  const isSuperAdmin = user?.role === "super_admin";

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "",
    isVerified: false,
  });

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const res = await apiFetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load users.");

      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      setUsers([]);
      setError(err.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const startEdit = (u) => {
    setEditingUser(u.id);
    setFormData({
      name: u.name,
      email: u.email,
      role: u.role,
      isVerified: u.isVerified,
    });
  };

  const updateUser = async (id) => {
    try {
      const res = await apiFetch(`/api/admin/users/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Update failed.");

      setEditingUser(null);
      fetchUsers();
    } catch (err) {
      setError(err.message || "Update failed.");
    }
  };

  const deleteUser = async (id, role) => {
    if (!isSuperAdmin) return;
    if (role === "super_admin") {
      setError("You cannot delete a super admin.");
      return;
    }
    if (!window.confirm("Are you sure you want to delete this user?")) return;

    try {
      const res = await apiFetch(`/api/admin/users/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Delete failed.");

      fetchUsers();
    } catch (err) {
      setError(err.message || "Delete failed.");
    }
  };

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className={styles.manageUsersContainer}>
            <div className={styles.headerRow}>
              <div>
                <h1 className={styles.title}>Manage users</h1>
                <p className={styles.subtitle}>Edit user details, roles, and verification.</p>
              </div>
            </div>

            {error && <div className="alert alertError">{error}</div>}

            {loading ? (
              <div className="card cardPad">Loading users...</div>
            ) : (
              <div className={styles.tableCard}>
                <table className={styles.usersTable}>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Verified</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          {editingUser === u.id ? (
                            <input
                              value={formData.name}
                              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                          ) : (
                            u.name
                          )}
                        </td>

                        <td>
                          {editingUser === u.id ? (
                            <input
                              value={formData.email}
                              onChange={(e) =>
                                setFormData({ ...formData, email: e.target.value })
                              }
                            />
                          ) : (
                            u.email
                          )}
                        </td>

                        <td>
                          {editingUser === u.id && isSuperAdmin ? (
                            <select
                              value={formData.role}
                              onChange={(e) =>
                                setFormData({ ...formData, role: e.target.value })
                              }
                              disabled={u.role === "super_admin"}
                            >
                              <option value="user">User</option>
                              <option value="admin">Admin</option>
                              <option value="super_admin">Super admin</option>
                            </select>
                          ) : (
                            u.role
                          )}
                        </td>

                        <td>
                          {editingUser === u.id ? (
                            <input
                              type="checkbox"
                              checked={formData.isVerified}
                              onChange={(e) =>
                                setFormData({ ...formData, isVerified: e.target.checked })
                              }
                            />
                          ) : u.isVerified ? (
                            "Yes"
                          ) : (
                            "No"
                          )}
                        </td>

                        <td className={styles.actionBtns}>
                          {editingUser === u.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => updateUser(u.id)}
                                className={styles.saveBtn}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUser(null)}
                                className={styles.cancelBtn}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(u)}
                                className={styles.editBtn}
                              >
                                Edit
                              </button>

                              {isSuperAdmin && (
                                <button
                                  type="button"
                                  className={styles.deleteBtn}
                                  onClick={() => deleteUser(u.id, u.role)}
                                >
                                  Delete
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ManageUsers;

