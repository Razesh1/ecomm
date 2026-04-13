import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/authContext";
import { CartProvider } from "./context/cartContext";

import Home from "./components/Home";
import Login from "./components/Login";
import Register from "./components/Register";
import Products from "./components/Products";
import ProductDetail from "./components/ProductDetail";
import OAuthSuccess from "./components/OAuthSuccess";

import AdminDashboard from "./pages/AdminDashboard";
import AddProduct from "./components/Addproduct";
import ManageProducts from "./components/manageProduct";

import CreateAdmin from "./pages/CreateAdmin";
import ForcePasswordChange from "./pages/ForcePasswordChange";
import VerifyEmail from "./pages/VerifyEmail";
import Cart from "./pages/Cart";
import MyOrders from "./pages/MyOrders";
import OrderDetails from "./pages/OrderDetails";
import AdminOrders from "./pages/AdminOrders";
import AdminOrderDetails from "./pages/AdminOrderDetails";
import PaymentResult from "./pages/PaymentResult";
import QrPayment from "./pages/QrPayment";

import RoleRoute from "./components/RoleRoute";
import ManageUsers from "./components/Manageusers";

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <Routes>
            {/* ================= PUBLIC ROUTES ================= */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/oauth-success" element={<OAuthSuccess />} />
            <Route path="/products" element={<Products />} />
            <Route path="/product/:slug" element={<ProductDetail />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/payment/result" element={<PaymentResult />} />
            <Route
              path="/payment/qr"
              element={
                <RoleRoute>
                  <QrPayment />
                </RoleRoute>
              }
            />

            {/* ================= AUTH-ONLY ROUTES ================= */}
  
            <Route
              path="/my-orders"
              element={
                <RoleRoute>
                  <MyOrders />
                </RoleRoute>
              }
            />

            <Route
              path="/my-orders/:id"
              element={
                <RoleRoute>
                  <OrderDetails />
                </RoleRoute>
              }
            />

            <Route
              path="/force-password-change"
              element={
                <RoleRoute>
                  <ForcePasswordChange />
                </RoleRoute>
              }
            />

            {/* ================= ADMIN + SUPER ADMIN ================= */}
            <Route
              path="/admin/dashboard"
              element={
                <RoleRoute allowedRoles={["admin", "super_admin"]}>
                  <AdminDashboard />
                </RoleRoute>
              }
            />

            <Route
              path="/admin/orders"
              element={
                <RoleRoute allowedRoles={["admin", "super_admin"]}>
                  <AdminOrders />
                </RoleRoute>
              }
            />

            <Route
              path="/admin/orders/:id"
              element={
                <RoleRoute allowedRoles={["admin", "super_admin"]}>
                  <AdminOrderDetails />
                </RoleRoute>
              }
            />

            <Route
              path="/admin/add-product"
              element={
                <RoleRoute allowedRoles={["admin", "super_admin"]}>
                  <AddProduct />
                </RoleRoute>
              }
            />

            <Route
              path="/admin/products"
              element={
                <RoleRoute allowedRoles={["admin", "super_admin"]}>
                  <ManageProducts />
                </RoleRoute>
              }
            />

            <Route path="/admin/users" element={
                <RoleRoute allowedRoles={["admin", "super_admin"]}>
                  <ManageUsers />
                </RoleRoute>
              }
              />
          

            {/* ================= SUPER ADMIN ONLY ================= */}
            <Route
              path="/admin/create-admin"
              element={
                <RoleRoute allowedRoles={["super_admin"]}>
                  <CreateAdmin />
                </RoleRoute>
              }
            />

            {/* ================= FALLBACK ================= */}
            <Route path="*" element={<Home />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
