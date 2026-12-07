import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { useAuth, useCart } from '../hooks/useStore';
import api, { formatCurrency, resolveImageUrl } from '../services/api';

function ProductDetailsContent({ id }) {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [recSource, setRecSource] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/products/${id}`),
      api.get(`/products/${id}/recommendations`).catch(() => ({ data: { recommendations: [] } })),
    ])
      .then(([prodRes, recRes]) => {
        if (!active) return;
        setProduct(prodRes.data.product);
        setRecommendations(recRes.data.recommendations || []);
        setRecSource(recRes.data.source || 'Related products');
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Product not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  async function handleAdd() {
    if (!user) {
      navigate('/login');
      return;
    }

    setAdding(true);
    setMessage('');
    setError('');
    try {
      await addToCart(product.id, quantity);
      setMessage('Added to your shopping cart.');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to add product to cart.');
    } finally {
      setAdding(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-700 border-t-transparent" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-lg font-semibold text-slate-900">{error || 'Product not found'}</p>
        <Link to="/products" className="mt-4 inline-block text-sm font-semibold text-emerald-700 hover:underline">
          &larr; Back to products
        </Link>
      </div>
    );
  }

  const outOfStock = Number(product.stock_quantity) <= 0;

  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <Link to="/products" className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-emerald-700">
          &larr; Back to Catalogue
        </Link>

        <div className="grid gap-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-2 lg:p-10">
          <div className="overflow-hidden rounded-2xl bg-slate-100">
            <img
              src={resolveImageUrl(product.image)}
              alt={product.product_name}
              className="h-full max-h-[460px] w-full object-cover"
            />
          </div>

          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                {product.category_name}
              </span>
              {product.vendor_store && (
                <Link
                  to={product.vendor_id ? `/products?vendor=${product.vendor_id}` : '/products'}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Sold by: {product.vendor_store}
                </Link>
              )}
              {Boolean(product.is_featured) && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                  Featured
                </span>
              )}
            </div>

            <h1 className="mt-3 text-3xl font-bold text-slate-900">{product.product_name}</h1>
            <p className="mt-4 text-2xl font-extrabold text-emerald-700">{formatCurrency(product.price)}</p>

            <p className="mt-4 leading-relaxed text-slate-600">
              {product.description || 'No additional description provided for this product.'}
            </p>

            <div className="mt-6 rounded-xl bg-slate-50 px-4 py-3 text-sm">
              <span className="font-medium text-slate-700">Availability: </span>
              {outOfStock ? (
                <span className="font-semibold text-rose-600">Out of stock</span>
              ) : (
                <span className="font-semibold text-emerald-700">{product.stock_quantity} units available</span>
              )}
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
            {message && (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                <span>{message}</span>
                <Link to="/cart" className="font-semibold underline">
                  View Cart
                </Link>
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-4 pt-8">
              <div className="flex items-center rounded-xl border border-slate-200">
                <button
                  type="button"
                  disabled={outOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3.5 py-2.5 text-lg font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  -
                </button>
                <span className="w-12 text-center text-sm font-semibold text-slate-900">{quantity}</span>
                <button
                  type="button"
                  disabled={outOfStock || quantity >= product.stock_quantity}
                  onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                  className="px-3.5 py-2.5 text-lg font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock || adding}
                onClick={handleAdd}
                className="flex-1 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                {outOfStock ? 'Out of Stock' : adding ? 'Adding to Cart...' : 'Add to Cart'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {recommendations.length > 0 && (
        <section>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900">{recSource}</h2>
            <p className="text-sm text-slate-500">Smart suggestions matched to this item</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {recommendations.map((rec) => (
              <ProductCard key={rec.id} product={rec} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function ProductDetailsPage() {
  const { id } = useParams();
  return <ProductDetailsContent key={id} id={id} />;
}
