import { useState, useContext } from "react";
import { AuthContext } from "../context/authContext";
import Navbar from "../components/Navbar";
import { useNavigate } from "react-router-dom";
import "./AddProduct.css"; // Import external CSS
import { apiFetch } from "../config/api";

const AddProduct = () => {
  const { token } = useContext(AuthContext);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    price: "",
    description: "",
    category_id: "",
    stock: "",
  });

  const [imageFile, setImageFile] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const onChangeText = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      const fd = new FormData();
      for (let key in form) fd.append(key, form[key]);
      if (imageFile) fd.append("image", imageFile);

      const res = await apiFetch("/api/products", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to add product");
        return;
      }

      setSuccess("Product added successfully");
      navigate("/admin/products");
    } catch (err) {
      console.error(err);
      setError("Server error");
    }
  };

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">Add product</h1>
              <p className="pageSubtitle">Create a new item in your store catalog.</p>
            </div>
          </div>

          <div className="addProductContainer card">
            <div className="addProductPad">
              {error && <div className="alert alertError">{error}</div>}
              {success && <div className="alert alertSuccess">{success}</div>}

              <form className="addProductForm" onSubmit={handleSubmit}>
                <div className="addField">
                  <label htmlFor="productName">Product name</label>
                  <input
                    id="productName"
                    name="name"
                    placeholder="Product name"
                    value={form.name}
                    onChange={onChangeText}
                    required
                  />
                </div>

                <div className="addField">
                  <label htmlFor="productPrice">Price</label>
                  <input
                    id="productPrice"
                    name="price"
                    placeholder="Price"
                    value={form.price}
                    onChange={onChangeText}
                    required
                  />
                </div>

                <div className="addField">
                  <label htmlFor="productDescription">Description</label>
                  <textarea
                    id="productDescription"
                    name="description"
                    placeholder="Description"
                    value={form.description}
                    onChange={onChangeText}
                  />
                </div>

                <div className="addField">
                  <label htmlFor="productCategory">Category ID</label>
                  <input
                    id="productCategory"
                    name="category_id"
                    placeholder="Category ID"
                    value={form.category_id}
                    onChange={onChangeText}
                    required
                  />
                </div>

                <div className="addField">
                  <label htmlFor="productStock">Stock</label>
                  <input
                    id="productStock"
                    name="stock"
                    placeholder="Stock"
                    value={form.stock}
                    onChange={onChangeText}
                  />
                </div>

                <div className="addField">
                  <label htmlFor="productImage">Image</label>
                  <input
                    id="productImage"
                    type="file"
                    accept="image/*"
                    onChange={(e) => setImageFile(e.target.files[0])}
                  />
                  <div className="helpText">JPEG/PNG recommended. Keep images under 2MB.</div>
                </div>

                <button className="btn btnPrimary" type="submit">
                  Add product
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddProduct;
