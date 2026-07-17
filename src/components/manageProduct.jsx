import { useCallback, useContext, useEffect, useState } from "react";
import { AuthContext } from "../context/authContext";
import Navbar from "./Navbar";
import "./ManageProducts.css"; // Import the CSS file
import { apiFetch, assetUrl } from "../config/api";

const ManageProducts = () => {
  const { token, loading: authLoading } = useContext(AuthContext);
  const [activeProducts, setActiveProducts] = useState([]);
  const [deletedProducts, setDeletedProducts] = useState([]);
  const [tab, setTab] = useState("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    price: "",
    description: "",
    category_id: "",
    stock: "",
    image: null,
  });

  // Fetch products
  const fetchProducts = useCallback(async () => {
    if (!token) {
      setError("No admin token provided");
      setLoading(false);
      return;
    }

    try {
      const res = await apiFetch("/api/products/all", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await res.text());

      const data = await res.json();
      setActiveProducts(data.filter((p) => p.is_active === 1));
      setDeletedProducts(data.filter((p) => p.is_active === 0));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!authLoading) fetchProducts();
  }, [authLoading, fetchProducts]);

  // Edit, Delete, Restore
  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      price: product.price,
      description: product.description,
      category_id: product.category_id,
      stock: product.stock,
      image: null,
    });
  };

  const handleChange = (e) => {
    if (e.target.name === "image") {
      setFormData({ ...formData, image: e.target.files[0] });
    } else {
      setFormData({ ...formData, [e.target.name]: e.target.value });
    }
  };

  const handleUpdate = async () => {
    try {
      const fd = new FormData();
      for (let key in formData) {
        if (formData[key] !== null) fd.append(key, formData[key]);
      }
      const res = await apiFetch(`/api/products/${editingProduct.id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) throw new Error(await res.text());
      alert("Product updated successfully");
      setEditingProduct(null);
      fetchProducts();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure?")) return;
    try {
      const res = await apiFetch(`/api/products/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await res.text());
      fetchProducts();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRestore = async (id) => {
    try {
      const res = await apiFetch(`/api/products/${id}/restore`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await res.text());
      fetchProducts();
    } catch (err) {
      alert(err.message);
    }
  };

  if (authLoading || loading) {
    return (
      <div>
        <Navbar />
        <div className="page">
          <div className="container">
            <div className="manageProductsContainer">
              <div className="manageHeader">
                <h1>Manage products</h1>
                <p>Loading products...</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <Navbar />
        <div className="page">
          <div className="container">
            <div className="manageProductsContainer">
              <div className="manageHeader">
                <h1>Manage products</h1>
                <div className="alert alertError">Error: {error}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const productsToShow = tab === "active" ? activeProducts : deletedProducts;

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="manageProductsContainer">
            <div className="manageHeader">
              <div>
                <h1>Manage products</h1>
                <p>View, edit, delete, and restore items in your catalog.</p>
              </div>
            </div>

            {/* Tabs */}
            <div className="tabsContainer" role="tablist" aria-label="Product status">
              <button
                type="button"
                role="tab"
                className={tab === "active" ? "activeTab" : ""}
                onClick={() => setTab("active")}
                aria-selected={tab === "active" ? "true" : "false"}
              >
                Active
              </button>
              <button
                type="button"
                role="tab"
                className={tab === "deleted" ? "activeTab" : ""}
                onClick={() => setTab("deleted")}
                aria-selected={tab === "deleted" ? "true" : "false"}
              >
                Deleted
              </button>
            </div>

            {/* Products grid */}
            <div className="productsGrid">
              {productsToShow.length === 0 ? (
                <div className="manageEmpty">No products</div>
              ) : (
                productsToShow.map((p) => (
                  <div className="productCard" key={p.id}>
                    <img
                      src={p.image_url ? assetUrl(p.image_url) : ""}
                      alt={p.name}
                      loading="lazy"
                    />
                    <h3 title={p.name}>{p.name}</h3>
                    <div className="productMeta">
                      <span className="productPrice">Rs. {p.price}</span>
                      <span className="productStock">Stock: {p.stock}</span>
                    </div>
                    <div className="productCategory">{p.category_name}</div>
                    {tab === "active" ? (
                      <div className="buttonGroup">
                        <button type="button" onClick={() => handleEdit(p)}>
                          Edit
                        </button>
                        <button type="button" onClick={() => handleDelete(p.id)}>
                          Delete
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => handleRestore(p.id)}>
                        Restore
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Edit Modal */}
            {editingProduct && (
              <div className="modalOverlay" role="dialog" aria-modal="true">
                <div className="modalContent">
                  <div className="modalHeader">
                    <h2>Edit product</h2>
                    <button
                      type="button"
                      className="modalClose"
                      onClick={() => setEditingProduct(null)}
                      aria-label="Close"
                    >
                      ×
                    </button>
                  </div>
                  <input
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Name"
                  />
                  <input
                    name="price"
                    type="number"
                    value={formData.price}
                    onChange={handleChange}
                    placeholder="Price"
                  />0
                  <input
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Description"
                  />
                  <input
                    name="category_id"
                    value={formData.category_id}
                    onChange={handleChange}
                    placeholder="Category ID"
                  />
                  <input
                    name="stock"
                    type="number"
                    value={formData.stock}
                    onChange={handleChange}
                    placeholder="Stock"
                  />
                  <input name="image" type="file" onChange={handleChange} />
                  <div className="modalButtons">
                    <button type="button" className="btn btnPrimary" onClick={handleUpdate}>
                      Update
                    </button>
                    <button
                      type="button"
                      className="btn btnSecondary"
                      onClick={() => setEditingProduct(null)}
                    >
                      Cancel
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

export default ManageProducts;
