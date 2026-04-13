import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { AuthContext } from "../context/authContext";
import { apiFetch } from "../config/api";
import "./Orders.css";

const formatDate = (value) => {
  try {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
  } catch {
    return "";
  }
};

const formatPaymentMethod = (value) => {
  const v = String(value || "").toLowerCase();
  if (!v) return "";
  if (v === "cod") return "Cash on delivery";
  if (v === "qr") return "QR";
  if (v === "esewa") return "eSewa";
  return v;
};

const canCancelStatus = (status) => {
  const v = String(status || "").toLowerCase();
  return ["payment_pending", "placed", "processing"].includes(v);
};

const steps = ["placed", "processing", "shipped", "delivered"];

const stepIndex = (status) => {
  const s = String(status || "").toLowerCase();
  if (s === "cancelled") return -1;
  if (s === "payment_pending") return 0;
  const idx = steps.indexOf(s);
  return idx >= 0 ? idx : 0;
};

const OrderDetails = () => {
  const { token, loading: authLoading } = useContext(AuthContext);
  const { id } = useParams();
  const navigate = useNavigate();

  const orderId = useMemo(() => Number.parseInt(id || "", 10), [id]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const [events, setEvents] = useState([]);
  const [cancelling, setCancelling] = useState(false);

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

  const cancelOrder = async () => {
    if (!token || !orderId) return;
    const ok = window.confirm("Cancel this order? This cannot be undone.");
    if (!ok) return;

    try {
      setCancelling(true);
      setError("");
      const res = await apiFetch(`/api/orders/${orderId}/cancel`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to cancel order.");
      await load();
    } catch (e) {
      setError(e.message || "Failed to cancel order.");
    } finally {
      setCancelling(false);
    }
  };

  const status = String(order?.status || "").toLowerCase();
  const progress = stepIndex(status);

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">Order #{orderId || "—"}</h1>
              <p className="pageSubtitle">Track status, delivery, and payment details.</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn btnSecondary" onClick={load} disabled={!canLoad || loading}>
                Refresh
              </button>
              <Link to="/my-orders" className="btn btnPrimary">
                Back to orders
              </Link>
            </div>
          </div>

          {error ? <div className="alert alertError">{error}</div> : null}

          {!authLoading && !token ? (
            <div className="card cardPad">
              Please log in to view this order.{" "}
              <Link to="/login" className="authLink">
                Go to login
              </Link>
            </div>
          ) : null}

          {loading ? <div className="card cardPad">Loading order...</div> : null}

          {order ? (
            <>
              <div className="card cardPad" style={{ display: "grid", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <span className="badge" data-status={order.status}>
                      {String(order.status).replace(/_/g, " ")}
                    </span>
                    <span className="helpText">Placed: {formatDate(order.created_at)}</span>
                    {order.payment?.provider ? (
                      <span className="helpText">
                        Payment:{" "}
                        <span style={{ fontWeight: 900 }}>{formatPaymentMethod(order.payment.provider)}</span>{" "}
                        ({String(order.payment.status || "").replace(/_/g, " ")})
                      </span>
                    ) : null}
                  </div>

                  {canCancelStatus(order.status) ? (
                    <button
                      type="button"
                      className="btn btnDanger"
                      onClick={cancelOrder}
                      disabled={cancelling}
                    >
                      {cancelling ? "Cancelling..." : "Cancel order"}
                    </button>
                  ) : null}
                </div>

                {status === "cancelled" ? (
                  <div className="alert alertError">This order was cancelled.</div>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    <div className="helpText" style={{ fontWeight: 900 }}>
                      Progress
                    </div>
                    <div style={{ display: "grid", gap: 8 }}>
                      {steps.map((s, idx) => (
                        <div
                          key={s}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 12,
                            padding: "10px 12px",
                            borderRadius: 14,
                            border: "1px solid rgba(15, 23, 42, 0.10)",
                            background: idx <= progress ? "rgba(22, 163, 74, 0.08)" : "rgba(255, 255, 255, 0.72)",
                          }}
                        >
                          <div style={{ fontWeight: 900 }}>{s}</div>
                          <div className="helpText">{idx <= progress ? "Done" : "Pending"}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="card cardPad" style={{ marginTop: 12 }}>
                <div style={{ fontWeight: 950, marginBottom: 8 }}>Totals</div>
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

              {order.fulfillment ? (
                <div className="card cardPad" style={{ marginTop: 12 }}>
                  <div style={{ fontWeight: 950, marginBottom: 8 }}>Tracking</div>
                  <div className="helpText" style={{ display: "grid", gap: 6 }}>
                    {order.fulfillment.courier_name ? (
                      <div>
                        <span style={{ fontWeight: 900 }}>Courier:</span> {order.fulfillment.courier_name}
                      </div>
                    ) : null}
                    {order.fulfillment.tracking_number ? (
                      <div>
                        <span style={{ fontWeight: 900 }}>Tracking #:</span> {order.fulfillment.tracking_number}
                      </div>
                    ) : null}
                    {order.fulfillment.tracking_url ? (
                      <div>
                        <a className="authLink" href={order.fulfillment.tracking_url} target="_blank" rel="noreferrer">
                          Open tracking link
                        </a>
                      </div>
                    ) : null}
                    {order.fulfillment.shipped_at ? (
                      <div>
                        <span style={{ fontWeight: 900 }}>Shipped:</span> {formatDate(order.fulfillment.shipped_at)}
                      </div>
                    ) : null}
                    {order.fulfillment.delivered_at ? (
                      <div>
                        <span style={{ fontWeight: 900 }}>Delivered:</span> {formatDate(order.fulfillment.delivered_at)}
                      </div>
                    ) : null}
                    {order.fulfillment.notes ? (
                      <div>
                        <span style={{ fontWeight: 900 }}>Notes:</span> {order.fulfillment.notes}
                      </div>
                    ) : null}
                    {!order.fulfillment.courier_name &&
                    !order.fulfillment.tracking_number &&
                    !order.fulfillment.tracking_url ? (
                      <div className="helpText">Tracking not added yet.</div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="card cardPad" style={{ marginTop: 12 }}>
                  <div style={{ fontWeight: 950, marginBottom: 8 }}>Tracking</div>
                  <div className="helpText">Tracking not added yet.</div>
                </div>
              )}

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

              <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
                <button type="button" className="btn btnSecondary" onClick={() => navigate("/products")}>
                  Continue shopping
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default OrderDetails;

