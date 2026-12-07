import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { useAuth } from '../hooks/useStore';
import api from '../services/api';

export default function HomePage() {
  const { user } = useAuth();
  const [featured, setFeatured] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [recBasis, setRecBasis] = useState('');
  const [categories, setCategories] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    async function loadHomeData() {
      try {
        const [prodRes, catRes, venRes, recRes] = await Promise.all([
          api.get('/products', { params: { featured: 'true', limit: 4 } }),
          api.get('/categories'),
          api.get('/auth/vendors'),
          api.get('/products/recommended'),
        ]);
        if (!active) return;
        setFeatured(prodRes.data.products || []);
        setCategories(catRes.data.categories || []);
        setVendors(venRes.data.vendors || []);
        setRecommended(recRes.data.recommendations || []);
        setRecBasis(recRes.data.basis || '');
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Unable to load marketplace items right now.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHomeData();
    return () => {
      active = false;
    };
  }, [user?.id]);

  function handleSearch(e) {
    e.preventDefault();
    const query = search.trim();
    navigate(query ? `/products?search=${encodeURIComponent(query)}` : '/products');
  }

  return (
    <div className="space-y-12">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 px-6 py-12 text-white shadow-lg sm:px-12 sm:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-block rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-100">
            Digital Marketplace for Nigerian SMEs
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Discover trusted local businesses across Nigeria.
          </h1>
          <p className="mt-4 text-base text-emerald-100 sm:text-lg">
            Shop verified SME vendors with transparent Naira pricing, city-based delivery estimates, real-time order tracking, and an AI shopping assistant.
          </p>

          <form onSubmit={handleSearch} className="mx-auto mt-8 flex max-w-xl flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search laptops, Adire jackets, books, skincare..."
              className="flex-1 rounded-xl border-0 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-amber-300"
            >
              Search Market
            </button>
          </form>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Shop by Category</h2>
          <Link to="/products" className="text-sm font-semibold text-emerald-700 hover:text-emerald-800">
            View all products &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${cat.id}`}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <div>
                <p className="font-semibold text-slate-900">{cat.category_name}</p>
                <p className="text-xs text-slate-500">{cat.product_count} products</p>
              </div>
              <span className="text-emerald-700">&rarr;</span>
            </Link>
          ))}
        </div>
      </section>

      {vendors.length > 0 && (
        <section>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Verified SME Vendors</h2>
              <p className="text-sm text-slate-500">Browse storefronts run by local Nigerian entrepreneurs</p>
            </div>
            <Link to="/register" className="text-sm font-semibold text-emerald-700 hover:underline">
              Open a Vendor Store &rarr;
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {vendors.map((v) => (
              <Link
                key={v.id}
                to={`/products?vendor=${v.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">{v.store_name || v.full_name}</h3>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {v.product_count} items
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm text-slate-500">
                  {v.store_description || `Managed by ${v.full_name}`}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Featured Products</h2>
            <p className="text-sm text-slate-500">Top picks highlighted across our marketplace</p>
          </div>
          <Link
            to="/products"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Browse Store
          </Link>
        </div>

        {loading && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
            {error}
          </div>
        )}

        {!loading && !error && featured.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {!loading && !error && recommended.length > 0 && (
        <section>
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Recommended For You</h2>
            <p className="text-sm text-slate-500">{recBasis}</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
