import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../hooks/useStore';
import api from '../services/api';
import { CartContext } from './contexts';

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cartState, setCartState] = useState({
    userId: null,
    items: [],
    totalAmount: 0,
    totalItems: 0,
  });

  const applyCartData = useCallback(
    (data, ownerId = user?.id ?? null) => {
      setCartState({
        userId: ownerId,
        items: data.items || [],
        totalAmount: Number(data.totalAmount || 0),
        totalItems: Number(data.totalItems || 0),
      });
    },
    [user?.id]
  );

  const fetchCart = useCallback(async () => {
    if (!user) return;
    const { data } = await api.get('/cart');
    applyCartData(data, user.id);
  }, [user, applyCartData]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .get('/cart')
      .then(({ data }) => {
        if (active) {
          applyCartData(data, user.id);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user, applyCartData]);

  async function addToCart(productId, quantity = 1) {
    const { data } = await api.post('/cart/add', { product_id: productId, quantity });
    applyCartData(data);
    return data;
  }

  async function updateQuantity(cartItemId, quantity) {
    const { data } = await api.put(`/cart/update/${cartItemId}`, { quantity });
    applyCartData(data);
    return data;
  }

  async function removeItem(cartItemId) {
    const { data } = await api.delete(`/cart/remove/${cartItemId}`);
    applyCartData(data);
    return data;
  }

  function clearLocalCart() {
    setCartState({ userId: user?.id ?? null, items: [], totalAmount: 0, totalItems: 0 });
  }

  const isCurrentUserCart = Boolean(user) && cartState.userId === user.id;
  const loading = Boolean(user) && !isCurrentUserCart;

  return (
    <CartContext.Provider
      value={{
        items: isCurrentUserCart ? cartState.items : [],
        totalAmount: isCurrentUserCart ? cartState.totalAmount : 0,
        totalItems: isCurrentUserCart ? cartState.totalItems : 0,
        loading,
        fetchCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearLocalCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
