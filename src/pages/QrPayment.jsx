import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";

const QrPayment = () => {
  const [params] = useSearchParams();
  const orderId = params.get("orderId");

  const qrSrc = useMemo(() => "/payment-qr.svg", []);

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">Pay via QR</h1>
              <p className="pageSubtitle">
                Scan the QR code to pay, then keep your payment screenshot for reference.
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

          <div className="card cardPad" style={{ display: "grid", gap: 12 }}>
            {orderId ? (
              <div style={{ fontWeight: 900 }}>Order #{orderId}</div>
            ) : (
              <div style={{ fontWeight: 900 }}>Order created</div>
            )}
            <div className="helpText">
              After you pay, an admin will confirm your payment and update the order status.
            </div>

            <div
              style={{
                display: "grid",
                placeItems: "center",
                padding: 12,
                borderRadius: 14,
                background: "rgba(15, 23, 42, 0.04)",
              }}
            >
              <img
                src={qrSrc}
                alt="Payment QR"
                style={{ width: 260, height: 260, objectFit: "contain" }}
              />
            </div>

            <div className="helpText">
              To use your own QR, replace `my-app/public/payment-qr.svg` (or put a PNG with the same name).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QrPayment;

