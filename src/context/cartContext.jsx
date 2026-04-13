import { createContext, useCallback, useMemo, useState } from "react";
import { apiFetch } from "../config/api";

export const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);

  const fetchCart = useCallback(async (token) => {
    if (!token) {
      setCartItems([]);
      return [];
    }

    const res = await apiFetch("/api/cart", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => []);
    const nextItems = Array.isArray(data) ? data : [];
    setCartItems(nextItems);
    return nextItems;
  }, []);

  const value = useMemo(
    () => ({ cartItems, setCartItems, fetchCart }),
    [cartItems, fetchCart]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};
