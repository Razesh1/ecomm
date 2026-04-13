import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import styles from "./Products.module.css";
import { apiFetch, assetUrl } from "../config/api";

const Products = ({ embedded = false }) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState("relevance");
  const [inStockOnly, setInStockOnly] = useState(false);

  const location = useLocation();
  const searchQuery = useMemo(() => {
    const queryParams = new URLSearchParams(location.search);
    return queryParams.get("search") || "";
  }, [location.search]);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError("");

        let url = "/api/products";
        if (searchQuery) {
          url = `/api/products/search?q=${encodeURIComponent(searchQuery)}`;
        }

        const res = await apiFetch(url);
        const data = await res.json().catch(() => []);
        setProducts(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Error:", err);
        setProducts([]);
        setError("Failed to load products. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [searchQuery]);

  const displayProducts = useMemo(() => {
    let next = Array.isArray(products) ? [...products] : [];

    if (inStockOnly) {
      next = next.filter((p) => Number(p.stock || 0) > 0);
    }

    if (sortBy === "price_asc") {
      next.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (sortBy === "price_desc") {
      next.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    } else if (sortBy === "name_asc") {
      next.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    } else if (sortBy === "newest") {
      next.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    }

    return next;
  }, [inStockOnly, products, sortBy]);

  const title = searchQuery ? `Search results for "${searchQuery}"` : "All products";
  const subtitle = searchQuery
    ? "Refine your search to find the right item."
    : "Browse the latest items from our catalog.";

  const content = (
    <div className={styles.productsBlock}>
      {!embedded && (
        <div className={styles.productsHeader}>
          <h1 className={styles.productsTitle}>{title}</h1>
          <p className={styles.productsSubtitle}>{subtitle}</p>
          <div className={styles.productsTools}>
            <div className={styles.productsToolGroup}>
              <label htmlFor="productsSort" className={styles.toolLabel}>
                Sort by
              </label>
              <select
                id="productsSort"
                className={styles.sortSelect}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="relevance">Relevance</option>
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to high</option>
                <option value="price_desc">Price: High to low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>

            <label className={styles.stockToggle}>
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
              />
              <span>In stock only</span>
            </label>
          </div>

          <div className={styles.productsMeta}>
            <span className="chip chipPrimary">
              {displayProducts.length} item{displayProducts.length === 1 ? "" : "s"}
            </span>
            {searchQuery ? <span className="chip">Search: {searchQuery}</span> : null}
          </div>
        </div>
      )}

      {error && <div className="alert alertError">{error}</div>}

      {loading ? (
        <div className={styles.skeletonGrid} aria-hidden="true">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className={styles.skeletonCard}>
              <div className={styles.skeletonMedia} />
              <div className={styles.skeletonLine} />
              <div className={styles.skeletonLineShort} />
            </div>
          ))}
        </div>
      ) : displayProducts.length === 0 ? (
        <div className={styles.state}>No products found.</div>
      ) : (
        <div className={styles.productsGrid}>
          {displayProducts.map((p) => (
            <Link key={p.id} to={`/product/${p.slug}`} className={styles.productLink}>
              <div className={styles.productCard}>
                <div className={styles.productMedia}>
                  <img
                    src={assetUrl(p.image_url)}
                    alt={p.name}
                    className={styles.productImage}
                    loading="lazy"
                  />
                </div>
                <div className={styles.productBody}>
                  <h3 className={styles.productName}>{p.name}</h3>
                  <div className={styles.productMeta}>
                    <span className={styles.productPrice}>Rs. {p.price}</span>
                    <span className={styles.productCta}>
                      {Number(p.stock || 0) > 0 ? "View details" : "Out of stock"}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );

  if (embedded) {
    return <div className="container">{content}</div>;
  }

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">{content}</div>
      </div>
    </div>
  );
};

export default Products;
