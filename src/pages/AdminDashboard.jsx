import { useContext } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { AuthContext } from "../context/authContext";
import "./AdminDashboard.css";

const AdminDashboard = () => {
  const { user } = useContext(AuthContext);

  const isAdmin = ["admin", "super_admin"].includes(user?.role);
  const isSuperAdmin = user?.role === "super_admin";

  if (!isAdmin) {
    return (
      <div>
        <Navbar />
        <div className="page">
          <div className="container">
            <div className="card cardPad adminDenied">
              <div className="adminDeniedTitle">Access denied</div>
              <div className="adminDeniedText">
                You don&apos;t have permission to view the admin dashboard.
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Navbar />
      <div className="page">
        <div className="container">
          <div className="pageHeader">
            <div>
              <h1 className="pageTitle">
                {isSuperAdmin ? "Super admin dashboard" : "Admin dashboard"}
              </h1>
              <p className="pageSubtitle">Manage products, orders, and users.</p>
            </div>
          </div>

          <div className="adminGrid">
            <Link to="/admin/products" className="adminCard">
              <div className="adminIcon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path
                    d="M7 7h10v14H7V7Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M9 3h6v4H9V3Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="adminCardTitle">Manage products</div>
              <div className="adminCardText">Edit, delete, restore, and view products.</div>
            </Link>

            <Link to="/admin/add-product" className="adminCard">
              <div className="adminIcon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 5v14M5 12h14"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="adminCardTitle">Add product</div>
              <div className="adminCardText">Create new items and publish them.</div>
            </Link>

            <Link to="/admin/orders" className="adminCard">
              <div className="adminIcon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path
                    d="M7 6h14v12H7V6Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M3 6h4v12H3V6Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M10 10h8M10 14h8"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="adminCardTitle">Manage orders</div>
              <div className="adminCardText">View and update customer orders.</div>
            </Link>

            {isSuperAdmin && (
              <Link to="/admin/users" className="adminCard">
                <div className="adminIcon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M4.5 20a7.5 7.5 0 0 1 15 0"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="adminCardTitle">Manage users</div>
                <div className="adminCardText">Edit roles, verification, and accounts.</div>
              </Link>
            )}

            {isSuperAdmin && (
              <Link to="/admin/create-admin" className="adminCard adminCardAccent">
                <div className="adminIcon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 2 4 5.5V11c0 5 3.4 9.3 8 10.5 4.6-1.2 8-5.5 8-10.5V5.5L12 2Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M12 7v6"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M12 16h.01"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="adminCardTitle">Create admin</div>
                <div className="adminCardText">Grant administrative access.</div>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;

