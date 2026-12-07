import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useCart } from '../hooks/useStore';
import { formatCurrency, resolveImageUrl } from '../services/api';

export default function ProductCard({ product }) {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState('');

  const outOfStock = Number(product.stock_quantity) <= 0;

  async function handleAddToCart() {
    if (!user) {
      navigate('/login');
      return;
    }

    setAdding(true);
    setFeedback('');
    try {
      await addToCart(product.id, 1);
      setFeedback('Added!');
      setTimeout(() => setFeedback(''), 1500);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Could not add');
    } finally {
      setAdding(false);
    }
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/products/${product.id}`} className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        <img
          src={resolveImageUrl(product.image)}
          alt={product.product_name}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        {Boolean(product.is_featured) && (
          <span className="absolute left-3 top-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-semibold text-amber-950 shadow-sm">
            Featured
          </span>
        )}
        {outOfStock && (
          <span className="absolute right-3 top-3 rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-semibold text-white">
            Out of Stock
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-emerald-700">
            {product.category_name}
          </span>
          {product.vendor_store && (
            <span className="truncate text-[11px] font-medium text-slate-400">
              {product.vendor_store}
            </span>
          )}
        </div>

        <Link
          to={`/products/${product.id}`}
          className="mt-1 line-clamp-1 text-base font-semibold text-slate-900 hover:text-emerald-700"
        >
          {product.product_name}
        </Link>
        <p className="mt-1 line-clamp-2 text-sm text-slate-500">
          {product.description || 'Quality Nigerian SME product ready for nationwide delivery.'}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <div>
            <p className="text-lg font-bold text-slate-900">{formatCurrency(product.price)}</p>
            <p className="text-xs text-slate-400">{product.stock_quantity} in stock</p>
          </div>

          <button
            type="button"
            disabled={outOfStock || adding}
            onClick={handleAddToCart}
            className="rounded-xl bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            {feedback || (adding ? 'Adding...' : 'Add to Cart')}
          </button>
        </div>
      </div>
    </article>
  );
}
