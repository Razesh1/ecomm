import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { AuthContext } from "../context/authContext";
import { apiFetch, assetUrl } from "../config/api";
import "./Cart.css";

const normalizePhone = (value) => String(value || "").replace(/\s+/g, " ").trim();
const allowedCities = ["Kathmandu", "Lalitpur", "Bhaktapur"];

const IconCash = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M4 7.5C4 6.11929 5.11929 5 6.5 5H17.5C18.8807 5 20 6.11929 20 7.5V16.5C20 17.8807 18.8807 19 17.5 19H6.5C5.11929 19 4 17.8807 4 16.5V7.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M8 8.8H16"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M12 10.7C10.8 10.7 9.8 11.6 9.8 12.8C9.8 14 10.8 14.9 12 14.9C13.2 14.9 14.2 14 14.2 12.8C14.2 11.6 13.2 10.7 12 10.7Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M7.2 16.1H16.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const IconQr = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M4 4H10V10H4V4Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M14 4H20V10H14V4Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M4 14H10V20H4V14Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M14 14H17V17H14V14Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M17 17H20V20H17V17Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M17 14H20"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M14 17V20"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const IconEsewa = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M5 6.5C5 5.67157 5.67157 5 6.5 5H17.5C18.3284 5 19 5.67157 19 6.5V17.5C19 18.3284 18.3284 19 17.5 19H6.5C5.67157 19 5 18.3284 5 17.5V6.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M8.2 9.2H15.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M8.2 12H13.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M8.2 14.8H15.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const submitExternalPaymentForm = (url, fields) => {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = String(url || "");
  form.style.display = "none";

  Object.entries(fields || {}).forEach(([name, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value == null ? "" : String(value);
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
  form.remove();
};

const Cart = () => {
  const { token, loading: authLoading } = useContext(AuthContext);
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [success, setSuccess] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [zones, setZones] = useState([]);
  const [shipping, setShipping] = useState({
    fullName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "Kathmandu",
    state: "",
    postalCode: "",
    landmark: "",
    notes: "",
  });

  const loadCart = async () => {
    if (!token) {
      setItems([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const res = await apiFetch("/api/cart", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => []);
      if (!res.ok) throw new Error(data.message || "Failed to load cart.");
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message || "Failed to load cart.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, authLoading]);

  useEffect(() => {
    const loadZones = async () => {
      try {
        const res = await apiFetch("/api/orders/delivery/zones");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return;
        setZones(Array.isArray(data.zones) ? data.zones : []);
      } catch {
        setZones([]);
      }
    };

    loadZones();
  }, []);

  const updateQty = async (itemId, quantity) => {
    const qty = Number.parseInt(quantity, 10);
    if (!Number.isInteger(qty) || qty <= 0) return;

    const res = await apiFetch("/api/cart/update", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ itemId, quantity: qty }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Failed to update cart.");
    await loadCart();
  };

  const removeItem = async (itemId) => {
    const res = await apiFetch(`/api/cart/${itemId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Failed to remove item.");
    await loadCart();
  };

  const total = items.reduce((sum, i) => sum + Number(i.subtotal || 0), 0);

  const deliveryFee = useMemo(() => {
    const city = shipping.city.trim().toLowerCase();
    const zone = zones.find((z) => String(z.city || "").trim().toLowerCase() === city);
    const fee = zone?.delivery_fee;
    const n = Number(fee);
    return Number.isFinite(n) ? n : 0;
  }, [zones, shipping.city]);

  const grandTotal = total + deliveryFee;

  const hasUnavailable = useMemo(
    () => items.some((i) => i.is_active === 0 || i.is_active === false),
    [items]
  );

  const shippingError = useMemo(() => {
    if (!shipping.fullName.trim()) return "Full name is required.";
    const phone = normalizePhone(shipping.phone);
    if (!phone) return "Phone is required.";
    if (phone.length < 7) return "Phone looks too short.";
    if (!shipping.addressLine1.trim()) return "Address is required.";
    const city = shipping.city.trim();
    if (!city) return "City is required.";
    if (!allowedCities.some((c) => c.toLowerCase() === city.toLowerCase())) {
      return "Delivery is available only in Kathmandu, Lalitpur, and Bhaktapur.";
    }
    return "";
  }, [shipping]);

  const checkout = async (method) => {
    if (!token) return;

    try {
      setCheckingOut(true);
      setError("");
      setSuccess("");

      if (shippingError) throw new Error(shippingError);

      const idempotencyKey =
        window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

      const res = await apiFetch("/api/orders/checkout", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          paymentMethod: method,
          shipping: { ...shipping, phone: normalizePhone(shipping.phone) },
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Checkout failed.");

      const orderId = data?.order?.id;
      setItems([]);

      if (method === "qr") {
        if (!orderId) throw new Error("Order created but missing order id.");
        navigate(`/payment/qr?orderId=${encodeURIComponent(String(orderId))}`);
        return;
      }

      if (method === "esewa") {
        const form = data?.order?.payment?.esewa;
        if (!form?.url || !form?.fields) {
          throw new Error("Unable to initialize eSewa payment.");
        }
        setSuccess("Redirecting to eSewa...");
        submitExternalPaymentForm(form.url, form.fields);
        return;
      }

      setSuccess("Order placed. You will pay on delivery.");
      navigate("/my-orders");
    } catch (e) {
      setError(e.message || "Checkout failed.");
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div>
      <Navbar />

      <div className="page">
        <div className="container">
          <div className="cartHeader">
            <div>
              <h1 className="cartTitle">Your cart</h1>
              <p className="cartSub">Review items and update quantities.</p>
            </div>
          </div>

          {authLoading || loading ? <div className="alert alertWarning">Loading...</div> : null}
          {error ? <div className="alert alertError">{error}</div> : null}
          {success ? <div className="alert alertSuccess">{success}</div> : null}

          {!authLoading && !token ? (
            <div className="card cardPad">Please log in to view your cart.</div>
          ) : null}

          {!loading && token && items.length === 0 ? (
            <div className="card cardPad">Your cart is empty.</div>
          ) : null}

          {items.length > 0 ? (
            <div className="cartList">
              {items.map((i) => (
                <div key={i.id} className="card cartItem">
                  <img
                    src={assetUrl(i.image_url)}
                    alt={i.name}
                    className="cartImage"
                    loading="lazy"
                  />

                  <div>
                    <div className="cartName">{i.name}</div>
                    <div className="cartMeta">
                      <div>Rs. {i.price}</div>
                      <div>Subtotal: Rs. {i.subtotal}</div>
                      {i.is_active === 0 || i.is_active === false ? (
                        <div style={{ color: "rgba(127, 29, 29, 0.95)", fontWeight: 800 }}>
                          Unavailable
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="cartRight">
                    <input
                      className="cartQty"
                      type="number"
                      min="1"
                      max={i.stock}
                      defaultValue={i.quantity}
                      onBlur={(e) => updateQty(i.id, e.target.value)}
                      aria-label={`Quantity for ${i.name}`}
                    />
                    <button
                      className="btn btnDanger"
                      onClick={() => removeItem(i.id)}
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}

              <div className="card cartTotalRow">
                <span className="cartTotalLabel">Items total</span>
                <span className="cartTotalValue">Rs. {total}</span>
              </div>

              <div className="card cartTotalRow" style={{ marginTop: 0 }}>
                <span className="cartTotalLabel">
                  Delivery fee{" "}
                  <span className="helpText" style={{ marginLeft: 6 }}>
                    ({shipping.city})
                  </span>
                </span>
                <span className="cartTotalValue">Rs. {deliveryFee}</span>
              </div>

              <div className="card cartTotalRow" style={{ marginTop: 0 }}>
                <span className="cartTotalLabel">Grand total</span>
                <span className="cartTotalValue">Rs. {grandTotal}</span>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
                {hasUnavailable ? (
                  <div className="alert alertError" style={{ width: "100%" }}>
                    Remove unavailable items before checkout.
                  </div>
                ) : null}

                <div className="card checkoutCard">
                  <div className="checkoutTop">
                    <div>
                      <div style={{ fontWeight: 950 }}>Delivery details</div>
                      <div className="helpText">Required for cash on delivery, QR, and eSewa orders.</div>
                    </div>
                    <div className="checkoutMethod">
                      <div style={{ fontWeight: 900 }}>Payment</div>
                      <div className="payOptions" role="radiogroup" aria-label="Payment method">
                        <label className={`payOption ${paymentMethod === "cod" ? "isSelected" : ""}`}>
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="cod"
                            checked={paymentMethod === "cod"}
                            onChange={() => setPaymentMethod("cod")}
                            disabled={checkingOut}
                          />
                          <span className="payIcon">
                            <IconCash size={18} />
                          </span>
                          <span className="payText">
                            <span className="payTitle">Cash on delivery</span>
                            <span className="paySub">Pay when you receive the item</span>
                          </span>
                        </label>

                        <label className={`payOption ${paymentMethod === "qr" ? "isSelected" : ""}`}>
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="qr"
                            checked={paymentMethod === "qr"}
                            onChange={() => setPaymentMethod("qr")}
                            disabled={checkingOut}
                          />
                          <span className="payIcon">
                            <IconQr size={18} />
                          </span>
                          <span className="payText">
                            <span className="payTitle">Pay via QR</span>
                            <span className="paySub">Scan QR and upload proof later</span>
                          </span>
                        </label>

                        <label className={`payOption ${paymentMethod === "esewa" ? "isSelected" : ""}`}>
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="esewa"
                            checked={paymentMethod === "esewa"}
                            onChange={() => setPaymentMethod("esewa")}
                            disabled={checkingOut}
                          />
                          <span className="payIcon">
                            <IconEsewa size={18} />
                          </span>
                          <span className="payText">
                            <span className="payTitle">eSewa</span>
                            <span className="paySub">Pay securely via eSewa test gateway</span>
                          </span>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="checkoutGrid">
                    <div className="checkoutField">
                      <label htmlFor="shipFullName">Full name</label>
                      <input
                        id="shipFullName"
                        value={shipping.fullName}
                        onChange={(e) => setShipping((p) => ({ ...p, fullName: e.target.value }))}
                        placeholder="Receiver name"
                        autoComplete="name"
                        disabled={checkingOut}
                      />
                    </div>
                    <div className="checkoutField">
                      <label htmlFor="shipPhone">Phone</label>
                      <input
                        id="shipPhone"
                        value={shipping.phone}
                        onChange={(e) => setShipping((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="98xxxxxxxx"
                        autoComplete="tel"
                        disabled={checkingOut}
                      />
                    </div>
                    <div className="checkoutField checkoutWide">
                      <label htmlFor="shipAddress1">Address</label>
                      <input
                        id="shipAddress1"
                        value={shipping.addressLine1}
                        onChange={(e) => setShipping((p) => ({ ...p, addressLine1: e.target.value }))}
                        placeholder="Street / Area / House no."
                        autoComplete="street-address"
                        disabled={checkingOut}
                      />
                    </div>
                    <div className="checkoutField checkoutWide">
                      <label htmlFor="shipAddress2">Address line 2 (optional)</label>
                      <input
                        id="shipAddress2"
                        value={shipping.addressLine2}
                        onChange={(e) => setShipping((p) => ({ ...p, addressLine2: e.target.value }))}
                        placeholder="Apartment / Floor / Nearby"
                        disabled={checkingOut}
                      />
                    </div>
                    <div className="checkoutField">
                      <label htmlFor="shipCity">City</label>
                      <select
                        id="shipCity"
                        value={shipping.city}
                        onChange={(e) => setShipping((p) => ({ ...p, city: e.target.value }))}
                        disabled={checkingOut}
                      >
                        {allowedCities.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="checkoutField">
                      <label htmlFor="shipState">State (optional)</label>
                      <input
                        id="shipState"
                        value={shipping.state}
                        onChange={(e) => setShipping((p) => ({ ...p, state: e.target.value }))}
                        placeholder="Bagmati"
                        disabled={checkingOut}
                      />
                    </div>
                    <div className="checkoutField">
                      <label htmlFor="shipPostal">Postal code (optional)</label>
                      <input
                        id="shipPostal"
                        value={shipping.postalCode}
                        onChange={(e) => setShipping((p) => ({ ...p, postalCode: e.target.value }))}
                        placeholder="44600"
                        disabled={checkingOut}
                      />
                    </div>
                    <div className="checkoutField">
                      <label htmlFor="shipLandmark">Landmark (optional)</label>
                      <input
                        id="shipLandmark"
                        value={shipping.landmark}
                        onChange={(e) => setShipping((p) => ({ ...p, landmark: e.target.value }))}
                        placeholder="Near ..."
                        disabled={checkingOut}
                      />
                    </div>
                    <div className="checkoutField checkoutWide">
                      <label htmlFor="shipNotes">Order notes (optional)</label>
                      <textarea
                        id="shipNotes"
                        value={shipping.notes}
                        onChange={(e) => setShipping((p) => ({ ...p, notes: e.target.value }))}
                        placeholder="Any delivery instructions..."
                        rows={3}
                        disabled={checkingOut}
                      />
                    </div>
                  </div>

                  {shippingError ? (
                    <div className="alert alertWarning" style={{ marginTop: 12 }}>
                      {shippingError}
                    </div>
                  ) : null}

                  <div className="checkoutActions">
                    <button
                      type="button"
                      className="btn btnPrimary"
                      onClick={() => checkout(paymentMethod)}
                      disabled={checkingOut || hasUnavailable || Boolean(shippingError)}
                    >
                      {checkingOut
                        ? "Placing order..."
                        : paymentMethod === "qr"
                          ? "Place order & pay via QR"
                          : paymentMethod === "esewa"
                            ? "Place order & pay with eSewa"
                          : "Place COD order"}
                    </button>
                    <button
                      type="button"
                      className="btn btnSecondary"
                      onClick={() => navigate("/products")}
                      disabled={checkingOut}
                    >
                      Continue shopping
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default Cart;
