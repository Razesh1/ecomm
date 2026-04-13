import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { AuthContext } from "../context/authContext";
import { apiFetch } from "../config/api";
import "./Orders.css";

const statusOptions = ["payment_pending", "placed", "paid", "processing", "shipped", "delivered", "cancelled"];

const formatDate = (value) => {
  try {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
  } catch {
    return "";
  }
};

const AdminOrderDetails = () => {
  const { token, loading: authLoading } = useContext(AuthContext);
  const { id } = useParams();

  const orderId = useMemo(() => Number.parseInt(id || "", 10), [id]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const [events, setEvents] = useState([]);

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [savingFulfillment, setSavingFulfillment] = useState(false);
  const [fulfillment, setFulfillment] = useState({
    courierName: "",
    trackingNumber: "",
    trackingUrl: "",
    notes: "",
  });

  const canLoad = useMemo(
    () => !authLoading && Boolean(token) && Number.isInteger(orderId) && orderId > 0,
    [authLoading, token, orderId]
  );

  const load = async () => {
    if (!canLoad) return;

    try {
      setLoading(true);
      setError("");

      const [orderRes, eventsRes] = await Promise.all([
        apiFetch(`/api/orders/${orderId}`, { headers: { Authorization: `Bearer ${token}` } }),
        apiFetch(`/api/orders/${orderId}/events`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const orderData = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok) throw new Error(orderData.message || "Failed to load order.");
      setOrder(orderData.order || null);

      const f = orderData?.order?.fulfillment || null;
      setFulfillment({
        courierName: f?.courier_name || "",
        trackingNumber: f?.tracking_number || "",
        trackingUrl: f?.tracking_url || "",
        notes: f?.notes || "",
      });

      const eventsData = await eventsRes.json().catch(() => ({}));
      if (eventsRes.ok) setEvents(Array.isArray(eventsData.events) ? eventsData.events : []);
      else setEvents([]);
    } catch (e) {
      setError(e.message || "Failed to load order.");
      setOrder(null);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canLoad, orderId]);

  const updateStatus = async (nextStatus) => {
    if (!token) return;

    try {
      setUpdatingStatus(true);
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
      await load();
    } catch (e) {
      setError(e.message || "Failed to update status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const saveFulfillment = async () => {
    if (!token) return;

    try {
      setSavingFulfillment(true);
      setError("");

      const res = await apiFetch(`/api/orders/admin/${orderId}/fulfillment`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(fulfillment),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to save tracking.");
      await load();
    } catch (e) {
      setError(e.message || "Failed to save tracking.");
    } finally {
      setSavingFulfillment(false);
    }
  };

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">Admin order #{orderId || "—"}</h1>
              <p className="pageSubtitle">Update status and tracking for fulfillment.</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn btnSecondary" onClick={load} disabled={!canLoad || loading}>
                Refresh
              </button>
              <Link to="/admin/orders" className="btn btnPrimary">
                Back to orders
              </Link>
            </div>
          </div>

          {error ? <div className="alert alertError">{error}</div> : null}
          {loading ? <div className="card cardPad">Loading order...</div> : null}

          {order ? (
            <>
              <div className="card cardPad" style={{ display: "grid", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <span className="badge" data-status={order.status}>
                      {String(order.status).replace(/_/g, " ")}
                    </span>
                    <span className="helpText">Placed: {formatDate(order.created_at)}</span>
                    <span className="helpText">Customer ID: {order.user_id}</span>
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <select
                      value={order.status}
                      onChange={(e) => updateStatus(e.target.value)}
                      disabled={updatingStatus}
                      aria-label="Update order status"
                    >
                      {statusOptions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    {updatingStatus ? <span className="helpText">Updating...</span> : null}
                  </div>
                </div>

                <div className="helpText" style={{ display: "grid", gap: 4 }}>
                  <div>
                    <span style={{ fontWeight: 900 }}>Items:</span> Rs. {order.items_total ?? "—"}
                  </div>
                  <div>
                    <span style={{ fontWeight: 900 }}>Delivery:</span> Rs. {order.delivery_fee ?? "—"}
                  </div>
                  <div>
                    <span style={{ fontWeight: 900 }}>Total:</span> Rs. {order.total_amount ?? "—"} ({order.currency})
                  </div>
                </div>
              </div>

              <div className="card cardPad" style={{ marginTop: 12 }}>
                <div style={{ fontWeight: 950, marginBottom: 8 }}>Tracking</div>
                <div style={{ display: "grid", gap: 10 }}>
                  <div className="helpText" style={{ display: "grid", gap: 6 }}>
                    <div style={{ display: "grid", gap: 6 }}>
                      <label style={{ fontWeight: 900 }}>Courier name</label>
                      <input
                        value={fulfillment.courierName}
                        onChange={(e) => setFulfillment((p) => ({ ...p, courierName: e.target.value }))}
                        placeholder="e.g., Pathao / DHL / Local courier"
                        disabled={savingFulfillment}
                      />
                    </div>
                    <div style={{ display: "grid", gap: 6 }}>
                      <label style={{ fontWeight: 900 }}>Tracking number</label>
                      <input
                        value={fulfillment.trackingNumber}
                        onChange={(e) => setFulfillment((p) => ({ ...p, trackingNumber: e.target.value }))}
                        placeholder="Tracking ID"
                        disabled={savingFulfillment}
                      />
                    </div>
                    <div style={{ display: "grid", gap: 6 }}>
                      <label style={{ fontWeight: 900 }}>Tracking URL</label>
                      <input
                        value={fulfillment.trackingUrl}
                        onChange={(e) => setFulfillment((p) => ({ ...p, trackingUrl: e.target.value }))}
                        placeholder="https://..."
                        disabled={savingFulfillment}
                      />
                    </div>
                    <div style={{ display: "grid", gap: 6 }}>
                      <label style={{ fontWeight: 900 }}>Notes</label>
                      <textarea
                        rows={3}
                        value={fulfillment.notes}
                        onChange={(e) => setFulfillment((p) => ({ ...p, notes: e.target.value }))}
                        placeholder="Optional notes"
                        disabled={savingFulfillment}
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="button" className="btn btnPrimary" onClick={saveFulfillment} disabled={savingFulfillment}>
                      {savingFulfillment ? "Saving..." : "Save tracking"}
                    </button>
                  </div>
                </div>
              </div>

              {order.shipping ? (
                <div className="card cardPad" style={{ marginTop: 12 }}>
                  <div style={{ fontWeight: 950, marginBottom: 8 }}>Delivery</div>
                  <div className="helpText" style={{ display: "grid", gap: 4 }}>
                    <div>
                      <span style={{ fontWeight: 900 }}>Name:</span> {order.shipping.full_name}
                    </div>
                    <div>
                      <span style={{ fontWeight: 900 }}>Phone:</span> {order.shipping.phone}
                    </div>
                    <div>
                      <span style={{ fontWeight: 900 }}>Address:</span> {order.shipping.address_line1}
                      {order.shipping.address_line2 ? `, ${order.shipping.address_line2}` : ""}
                    </div>
                    <div>
                      <span style={{ fontWeight: 900 }}>City:</span> {order.shipping.city}
                      {order.shipping.state ? `, ${order.shipping.state}` : ""}
                      {order.shipping.postal_code ? ` ${order.shipping.postal_code}` : ""}
                    </div>
                    {order.shipping.landmark ? (
                      <div>
                        <span style={{ fontWeight: 900 }}>Landmark:</span> {order.shipping.landmark}
                      </div>
                    ) : null}
                    {order.shipping.notes ? (
                      <div>
                        <span style={{ fontWeight: 900 }}>Notes:</span> {order.shipping.notes}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="card cardPad" style={{ marginTop: 12 }}>
                <div style={{ fontWeight: 950, marginBottom: 8 }}>Items</div>
                <div className="itemsList" style={{ marginTop: 0 }}>
                  {(order.items || []).map((it) => (
                    <div key={it.id ?? `${it.product_id}-${it.product_name}`} className="itemRow">
                      <div>
                        <div className="itemName">{it.product_name}</div>
                        <div className="itemMeta">
                          Rs. {it.unit_price} × {it.quantity}
                        </div>
                      </div>
                      <div style={{ fontWeight: 950 }}>Rs. {it.line_total}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card cardPad" style={{ marginTop: 12 }}>
                <div style={{ fontWeight: 950, marginBottom: 8 }}>Timeline</div>
                {events.length ? (
                  <div className="helpText" style={{ display: "grid", gap: 8 }}>
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          justifyContent: "space-between",
                          gap: 12,
                          padding: "10px 12px",
                          borderRadius: 14,
                          border: "1px solid rgba(15, 23, 42, 0.10)",
                          background: "rgba(255, 255, 255, 0.72)",
                        }}
                      >
                        <div style={{ display: "grid", gap: 2 }}>
                          <div style={{ fontWeight: 900 }}>{String(ev.event_type).replace(/_/g, " ")}</div>
                          {ev.message ? <div className="helpText">{ev.message}</div> : null}
                        </div>
                        <div className="helpText">{formatDate(ev.created_at)}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="helpText">No timeline events yet.</div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default AdminOrderDetails;

