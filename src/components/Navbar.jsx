import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useContext, useEffect, useMemo, useState } from "react";
import { AuthContext } from "../context/authContext";
import { CartContext } from "../context/cartContext";
import "./Navbar.css";

const Navbar = () => {
  const { user, token, logout, loading } = useContext(AuthContext);
  const { cartItems, fetchCart } = useContext(CartContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (loading) return;
    fetchCart(token).catch(() => undefined);
  }, [fetchCart, loading, token]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [cartItems]
  );

  const handleSearch = () => {
    if (searchTerm.trim() !== "") {
      navigate(`/products?search=${encodeURIComponent(searchTerm)}`);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSearch();
  };

  if (loading) {
    return (
      <nav className="navbar">
        <div className="nav-container">
          <NavLink to="/" className="nav-brand">
            <span className="brandDot" />
            <span>NovaCart</span>
          </NavLink>
          <div className="navLoading">Loading account...</div>
        </div>
      </nav>
    );
  }

  return (
    <nav className="navbar">
      <div className="nav-container">
        <NavLink to="/" className="nav-brand" onClick={() => setMenuOpen(false)}>
          <span className="brandDot" />
          <span>NovaCart</span>
        </NavLink>

        <button
          type="button"
          className="hamburger"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen ? "true" : "false"}
        >
          <span className={menuOpen ? "bar open" : "bar"}></span>
          <span className={menuOpen ? "bar open" : "bar"}></span>
          <span className={menuOpen ? "bar open" : "bar"}></span>
        </button>

        <div className={menuOpen ? "nav-right active" : "nav-right"}>
          <form className="nav-search" onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Search products, e.g. headphones"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search products"
            />
            <button type="submit">Search</button>
          </form>

          <NavLink
            to="/"
            end
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Home
          </NavLink>
          <NavLink
            to="/products"
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Products
          </NavLink>
          <NavLink to="/cart" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Cart
            {cartCount > 0 ? <span className="navBadge">{cartCount}</span> : null}
          </NavLink>

          {user && ["admin", "super_admin"].includes(user.role) && (
            <NavLink
              to="/admin/dashboard"
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              {user.role === "super_admin" ? "Super Admin" : "Admin"} dashboard
            </NavLink>
          )}

          {user ? (
            <>
              <NavLink
                to="/my-orders"
                className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
              >
                My orders
              </NavLink>
              <span className="nav-user">Hi, {user.name || user.email}</span>
              <button
                className="nav-btn"
                onClick={() => {
                  logout();
                  setMenuOpen(false);
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <NavLink to="/login" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
              Login
            </NavLink>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
