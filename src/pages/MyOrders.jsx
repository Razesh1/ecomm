import { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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

const MyOrders = () => {
  const { token, loading: authLoading } = useContext(AuthContext);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("all");

  const canLoad = useMemo(() => !authLoading && Boolean(token), [authLoading, token]);

  const filteredOrders = useMemo(() => {
    const statusOf = (o) => String(o?.status || "").toLowerCase();
    const isActive = (s) => ["payment_pending", "placed", "processing", "shipped"].includes(s);

    if (filter === "active") return orders.filter((o) => isActive(statusOf(o)));
    if (filter === "delivered") return orders.filter((o) => statusOf(o) === "delivered");
    if (filter === "cancelled") return orders.filter((o) => statusOf(o) === "cancelled");
    return orders;
  }, [orders, filter]);

  const loadOrders = async () => {
    if (!token) return;

    try {
      setLoading(true);
      setError("");
      const res = await apiFetch("/api/orders/my", {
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
    if (!authLoading && !token) setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canLoad]);

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">My orders</h1>
              <p className="pageSubtitle">Track your purchases and order history.</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn btnSecondary" onClick={loadOrders} disabled={!token}>
                Refresh
              </button>
              <Link to="/products" className="btn btnPrimary">
                Browse products
              </Link>
            </div>
          </div>

          {token ? (
            <div className="ordersFilters">
              <button
                type="button"
                className={`btn btnSecondary ${filter === "all" ? "ordersFilterActive" : ""}`}
                onClick={() => setFilter("all")}
              >
                All ({orders.length})
              </button>
              <button
                type="button"
                className={`btn btnSecondary ${filter === "active" ? "ordersFilterActive" : ""}`}
                onClick={() => setFilter("active")}
              >
                Active
              </button>
              <button
                type="button"
                className={`btn btnSecondary ${filter === "delivered" ? "ordersFilterActive" : ""}`}
                onClick={() => setFilter("delivered")}
              >
                Delivered
              </button>
              <button
                type="button"
                className={`btn btnSecondary ${filter === "cancelled" ? "ordersFilterActive" : ""}`}
                onClick={() => setFilter("cancelled")}
              >
                Cancelled
              </button>
            </div>
          ) : null}

          {error ? <div className="alert alertError">{error}</div> : null}

          {!authLoading && !token ? (
            <div className="card cardPad">
              Please log in to view your orders.{" "}
              <Link to="/login" className="authLink">
                Go to login
              </Link>
            </div>
          ) : null}

          {loading ? <div className="card cardPad">Loading orders...</div> : null}

          {!loading && token && orders.length === 0 ? (
            <div className="card cardPad">
              You don&apos;t have any orders yet.{" "}
              <Link to="/cart" className="authLink">
                Go to cart
              </Link>
            </div>
          ) : null}

          {!loading && token && orders.length > 0 && filteredOrders.length === 0 ? (
            <div className="card cardPad">No orders match this filter.</div>
          ) : null}

          {filteredOrders.length > 0 ? (
            <div className="ordersList">
              {filteredOrders.map((o) => (
                <div key={o.id} className="card orderCard">
                  <div className="orderTop">
                    <div>
                      <div className="orderId">Order #{o.id}</div>
                      <div className="orderMeta">
                        <span>{formatDate(o.created_at)}</span>
                        <span>•</span>
                        <span>Rs. {o.total_amount}</span>
                        {o.payment_method ? (
                          <>
                            <span>•</span>
                            <span>{formatPaymentMethod(o.payment_method)}</span>
                          </>
                        ) : null}
                        {o.city ? (
                          <>
                            <span>•</span>
                            <span>{o.city}</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <div className="badge" data-status={o.status}>
                      {String(o.status).replace(/_/g, " ")}
                    </div>
                  </div>
                  <div className="orderActions">
                    <Link to={`/my-orders/${o.id}`} className="btn btnSecondary">
                      View details
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default MyOrders;
