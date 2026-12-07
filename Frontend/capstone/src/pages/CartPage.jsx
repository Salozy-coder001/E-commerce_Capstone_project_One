import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../hooks/useStore';
import { formatCurrency, resolveImageUrl } from '../services/api';

export default function CartPage() {
  const { items, totalAmount, totalItems, loading, updateQuantity, removeItem } = useCart();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function handleQuantityChange(itemId, nextQty) {
    setBusyId(itemId);
    setError('');
    try {
      await updateQuantity(itemId, nextQty);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update quantity.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(itemId) {
    setBusyId(itemId);
    setError('');
    try {
      await removeItem(itemId);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove item.');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-700 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Shopping Cart</h1>
          <p className="text-sm text-slate-500">{totalItems} item(s) in your cart</p>
        </div>
        <Link to="/products" className="text-sm font-semibold text-emerald-700 hover:underline">
          Continue Shopping
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <p className="text-lg font-semibold text-slate-900">Your cart is empty</p>
          <p className="mt-1 text-sm text-slate-500">Explore our Nigerian SME marketplace and add products to get started.</p>
          <Link
            to="/products"
            className="mt-6 inline-block rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <img
                  src={resolveImageUrl(item.image)}
                  alt={item.product_name}
                  className="h-24 w-24 rounded-xl bg-slate-100 object-cover"
                />

                <div className="flex-1">
                  <span className="text-xs font-medium uppercase text-emerald-700">{item.category_name}</span>
                  <Link
                    to={`/products/${item.product_id}`}
                    className="block text-base font-semibold text-slate-900 hover:text-emerald-700"
                  >
                    {item.product_name}
                  </Link>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatCurrency(item.price)} each &bull; {item.stock_quantity} in stock
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="flex items-center rounded-xl border border-slate-200">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleQuantityChange(item.id, item.quantity - 1)}
                      className="px-3 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="w-9 text-center text-sm font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={busyId === item.id || item.quantity >= item.stock_quantity}
                      onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                      className="px-3 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>

                  <p className="w-28 text-right font-bold text-slate-900">
                    {formatCurrency(item.subtotal)}
                  </p>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleRemove(item.id)}
                    className="rounded-lg p-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                    title="Remove item"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Cart Summary</h2>
            <div className="mt-4 space-y-2 border-b border-slate-100 pb-4 text-sm text-slate-600">
              <div className="flex justify-between">
                <span>Items ({totalItems})</span>
                <span>{formatCurrency(totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                <span className="text-slate-500">Calculated at checkout</span>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-lg font-bold text-slate-900">
              <span>Subtotal</span>
              <span className="text-emerald-700">{formatCurrency(totalAmount)}</span>
            </div>
            <Link
              to="/checkout"
              className="mt-6 block w-full rounded-xl bg-emerald-700 py-3 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
            >
              Proceed to Checkout
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
