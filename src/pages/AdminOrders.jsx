import { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { AuthContext } from "../context/authContext";
import { apiFetch } from "../config/api";
import "./Orders.css";

const statusOptions = ["payment_pending", "placed", "paid", "processing", "shipped", "delivered", "cancelled"];

const formatPaymentMethod = (value) => {
  const v = String(value || "").toLowerCase();
  if (!v) return "—";
  if (v === "cod") return "Cash on delivery";
  if (v === "qr") return "QR";
  if (v === "esewa") return "eSewa";
  return v;
};

const formatDate = (value) => {
  try {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
  } catch {
    return "";
  }
};

const AdminOrders = () => {
  const { token, user, loading: authLoading } = useContext(AuthContext);
  const isAdmin = useMemo(
    () => ["admin", "super_admin"].includes(user?.role),
    [user?.role]
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState([]);
  const [updatingId, setUpdatingId] = useState(null);

  const canLoad = useMemo(() => !authLoading && Boolean(token) && isAdmin, [authLoading, token, isAdmin]);

  const loadOrders = async () => {
    if (!token) return;

    try {
      setLoading(true);
      setError("");
      const res = await apiFetch("/api/orders/admin/all", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load orders.");
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (e) {
      setOrders([]);
      setError(e.message || "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canLoad) loadOrders();
    if (!authLoading && (!token || !isAdmin)) setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canLoad]);

  const updateStatus = async (orderId, nextStatus) => {
    if (!token) return;

    try {
      setUpdatingId(orderId);
      setError("");

      const res = await apiFetch(`/api/orders/admin/${orderId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to update status.");

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
    } catch (e) {
      setError(e.message || "Failed to update status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">Manage orders</h1>
              <p className="pageSubtitle">Review orders and update their status.</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn btnSecondary" onClick={loadOrders} disabled={!canLoad}>
                Refresh
              </button>
              <Link to="/admin/dashboard" className="btn btnPrimary">
                Back to dashboard
              </Link>
            </div>
          </div>

          {error ? <div className="alert alertError">{error}</div> : null}

          {!authLoading && (!token || !isAdmin) ? (
            <div className="card cardPad">Admin access required.</div>
          ) : null}

          {loading ? <div className="card cardPad">Loading orders...</div> : null}

          {!loading && orders.length === 0 && canLoad ? (
            <div className="card cardPad">No orders yet.</div>
          ) : null}

          {orders.length > 0 ? (
            <div className="ordersTableWrap">
              <table className="ordersTable">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Payment</th>
                    <th>Delivery</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Placed</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td style={{ fontWeight: 950 }}>
                        <Link to={`/admin/orders/${o.id}`} className="authLink">
                          #{o.id}
                        </Link>
                      </td>
                      <td>
                        <div style={{ fontWeight: 900 }}>{o.name || "—"}</div>
                        <div className="helpText">{o.email || ""}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 900 }}>{formatPaymentMethod(o.payment_method)}</div>
                        <div className="helpText">{o.payment_status ? String(o.payment_status) : ""}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 900 }}>{o.ship_name || "—"}</div>
                        <div className="helpText">{o.ship_phone || ""}</div>
                        <div className="helpText">{o.ship_city || ""}</div>
                      </td>
                      <td style={{ fontWeight: 900 }}>
                        {o.currency} {o.total_amount}
                        {o.delivery_fee != null ? (
                          <div className="helpText">Delivery: {o.delivery_fee}</div>
                        ) : null}
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                          <span className="badge" data-status={o.status}>
                            {String(o.status).replace(/_/g, " ")}
                          </span>
                          <select
                            value={o.status}
                            onChange={(e) => updateStatus(o.id, e.target.value)}
                            disabled={updatingId === o.id}
                            aria-label={`Update status for order ${o.id}`}
                          >
                            {statusOptions.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td>{formatDate(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default AdminOrders;
