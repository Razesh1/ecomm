import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { AuthContext } from "../context/authContext";
import { apiFetch } from "../config/api";

const PaymentResult = () => {
  const { token, loading: authLoading } = useContext(AuthContext);
  const [params] = useSearchParams();

  const status = (params.get("status") || "failed").toLowerCase();
  const orderId = params.get("orderId");
  const message = params.get("message");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const [payment, setPayment] = useState(null);

  const canLoad = useMemo(
    () => !authLoading && Boolean(token) && Boolean(orderId),
    [authLoading, token, orderId]
  );

  useEffect(() => {
    const load = async () => {
      if (!canLoad) return;
      try {
        setLoading(true);
        setError("");
        const res = await apiFetch(`/api/payments/esewa/status/${orderId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Failed to load payment status.");
        setOrder(data.order || null);
        setPayment(data.payment || null);
      } catch (e) {
        setError(e.message || "Failed to load payment status.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [canLoad, orderId, token]);

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">Payment {status === "success" ? "successful" : "failed"}</h1>
              <p className="pageSubtitle">
                {message ? message : "Your payment status has been updated."}
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link to="/my-orders" className="btn btnSecondary">
                My orders
              </Link>
              <Link to="/products" className="btn btnPrimary">
                Continue shopping
              </Link>
            </div>
          </div>

          {status === "success" ? (
            <div className="alert alertSuccess">Thanks! Your payment was verified.</div>
          ) : (
            <div className="alert alertError">Payment was not completed.</div>
          )}

          {error ? <div className="alert alertError">{error}</div> : null}

          {orderId ? (
            <div className="card cardPad" style={{ marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 900 }}>Order #{orderId}</div>
                  <div className="helpText">
                    {authLoading
                      ? "Checking order status..."
                      : token
                        ? "Order status is fetched from the server."
                        : "Log in to view full order details."}
                  </div>
                </div>
                {loading ? <div className="helpText">Loading...</div> : null}
              </div>

              {order ? (
                <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                  <div className="helpText">
                    Status: <span style={{ fontWeight: 800 }}>{String(order.status).replace(/_/g, " ")}</span>
                  </div>
                  <div className="helpText">
                    Total: <span style={{ fontWeight: 800 }}>Rs. {order.total_amount}</span> ({order.currency})
                  </div>
                </div>
              ) : null}

              {payment ? (
                <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                  <div className="helpText">
                    Provider: <span style={{ fontWeight: 800 }}>{payment.provider}</span>
                  </div>
                  <div className="helpText">
                    Payment status:{" "}
                    <span style={{ fontWeight: 800 }}>{String(payment.status).replace(/_/g, " ")}</span>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="card cardPad" style={{ marginTop: 14 }}>
              Missing order id in return URL.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentResult;

