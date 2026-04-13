import { Link, useNavigate, useParams } from "react-router-dom";
import { useEffect, useState, useContext } from "react";
import { AuthContext } from "../context/authContext";
import Navbar from "./Navbar";
import styles from "./ProductDetail.module.css";
import { apiFetch, assetUrl } from "../config/api";

const ProductDetail = () => {
  const { slug } = useParams();
  const { token, loading: authLoading } = useContext(AuthContext);
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mainImage, setMainImage] = useState("");
  const [showPopup, setShowPopup] = useState(false);
  const [error, setError] = useState("");

  // ----------------------------
  // Fetch product by slug
  // ----------------------------
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        const res = await apiFetch(`/api/products/slug/${slug}`);
        if (!res.ok) throw new Error("Product not found");

        const data = await res.json();
        setProduct(data);
        setMainImage(data.image_url ? assetUrl(data.image_url) : "");
        setError("");
      } catch (err) {
        console.error(err);
        setProduct(null);
        setError("Product not found.");
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [slug]);

  // ----------------------------
  // Add to cart (stock-aware)
  // ----------------------------
  const handleAddToCart = async () => {
    if (authLoading) return;
    if (!token) {
      setError("Please log in to add items to your cart.");
      return;
    }

    const availableStock = Number.parseInt(product?.stock, 10);
    if (!product.is_active) {
      setError("This product is currently unavailable.");
      return;
    }
    if (!Number.isInteger(availableStock) || availableStock <= 0) {
      setError("This product is out of stock.");
      return;
    }

    try {
      setError("");
      const res = await apiFetch("/api/cart/add", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId: product.id, quantity: 1 }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to add to cart.");
        return;
      }

      setShowPopup(true);
      setTimeout(() => setShowPopup(false), 3000);
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    }
  };

  if (loading) {
    return (
      <div>
        <Navbar />
        <div className="page">
          <div className="container">
            <p className={styles.centerText}>Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div>
        <Navbar />
        <div className="page">
          <div className="container">
            <div className={styles.stateCard}>
              <p className={styles.centerText}>{error || "Product not found."}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const parsedPrice = Number(product.price);
  const formattedPrice = Number.isFinite(parsedPrice)
    ? parsedPrice.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : product.price;

  const stockCount = Number.parseInt(product.stock, 10);
  const safeStock = Number.isInteger(stockCount) && stockCount > 0 ? stockCount : 0;
  const isActive = Boolean(product.is_active);
  const inStock = isActive && safeStock > 0;
  const lowStock = inStock && safeStock <= 5;

  let stockLabel = "Out of stock";
  let stockTone = styles.stockStateOut;
  if (!isActive) {
    stockLabel = "Currently unavailable";
  } else if (lowStock) {
    stockLabel = `Only ${safeStock} left in stock`;
    stockTone = styles.stockStateLow;
  } else if (inStock) {
    stockLabel = `${safeStock} available and ready to ship`;
    stockTone = styles.stockStateIn;
  }

  const descriptionText =
    String(product.description || "").trim() || "No additional product description is available yet.";

  const productHighlights = [
    "Secure checkout with multiple payment methods",
    "Real-time stock and order status updates",
    "Fast support from our ecommerce operations team",
  ];

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className={styles.detailShell}>
            <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
              <Link to="/">Home</Link>
              <span>/</span>
              <Link to="/products">Products</Link>
              <span>/</span>
              <span aria-current="page">{product.name}</span>
            </nav>

            <div className={styles.heroGrid}>
              <section className={styles.galleryPanel}>
                <div className={styles.galleryFrame}>
                  {mainImage ? (
                    <img src={mainImage} alt={product.name} className={styles.mainImage} />
                  ) : (
                    <div className={styles.imagePlaceholder} aria-hidden="true">
                      <span>{String(product.name || "P").slice(0, 1).toUpperCase()}</span>
                    </div>
                  )}
                </div>
                <div className={styles.thumbRail}>
                  <button type="button" className={styles.thumbActive} aria-label="Current product image">
                    {mainImage ? <img src={mainImage} alt={product.name} /> : <span>1</span>}
                  </button>
                  <span className={styles.thumbHint}>Product preview</span>
                </div>
              </section>

              <section className={styles.infoPanel}>
                <div className={styles.summaryCard}>
                  <div className={styles.metaRow}>
                    {product.category_name ? (
                      <span className={`chip chipPrimary ${styles.metaChip}`}>{product.category_name}</span>
                    ) : null}
                    <span className={styles.skuText}>SKU #{String(product.id).padStart(4, "0")}</span>
                  </div>

                  <h1 className={styles.productTitle}>{product.name}</h1>
                  <p className={styles.productPrice}>Rs. {formattedPrice}</p>
                  <p className={styles.productPriceNote}>Inclusive of all taxes</p>
                  <div className={`${styles.stockState} ${stockTone}`}>{stockLabel}</div>
                  <p className={styles.productDescription}>{descriptionText}</p>
                </div>

                <aside className={styles.purchaseCard}>
                  <h2 className={styles.purchaseTitle}>Buy with confidence</h2>
                  <p className={styles.purchaseSubtitle}>
                    Reliable checkout, delivery updates, and a secure order flow.
                  </p>

                  {error && <div className="alert alertError">{error}</div>}

                  <button
                    className={`btn btnPrimary ${styles.addToCartBtn}`}
                    onClick={handleAddToCart}
                    disabled={!inStock}
                  >
                    {inStock ? "Add to cart" : "Out of stock"}
                  </button>

                  <div className={styles.benefitsList}>
                    {productHighlights.map((point) => (
                      <p key={point} className={styles.benefitItem}>
                        {point}
                      </p>
                    ))}
                  </div>
                </aside>
              </section>
            </div>

            <section className={styles.detailsCard}>
              <h2 className={styles.detailsTitle}>Product details</h2>
              <p className={styles.detailsText}>{descriptionText}</p>
            </section>

            {showPopup && (
              <div className={styles.cartPopup} role="status" aria-live="polite">
                {mainImage ? <img src={mainImage} alt={product.name} /> : <div className={styles.popupFallback} />}
                <div className={styles.popupContent}>
                  <p>{product.name} added to cart.</p>
                  <div className={styles.popupButtons}>
                    <button className="btn btnPrimary" onClick={() => navigate("/cart")}>
                      View cart
                    </button>
                    <button
                      className="btn btnSecondary"
                      onClick={() => setShowPopup(false)}
                    >
                      Continue shopping
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
