import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import api from '../services/api';

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeSearch = searchParams.get('search') || '';
  const activeCategory = searchParams.get('category') || 'all';
  const activeVendor = searchParams.get('vendor') || 'all';
  const activeSort = searchParams.get('sort') || 'newest';
  const activePage = Math.max(1, parseInt(searchParams.get('page') || '1', 10));

  const [searchDraft, setSearchDraft] = useState(activeSearch);
  const [prevActiveSearch, setPrevActiveSearch] = useState(activeSearch);
  if (activeSearch !== prevActiveSearch) {
    setPrevActiveSearch(activeSearch);
    setSearchDraft(activeSearch);
  }

  const [categories, setCategories] = useState([]);
  const [vendors, setVendors] = useState([]);

  const queryKey = `${activeSearch}|${activeCategory}|${activeVendor}|${activeSort}|${activePage}`;
  const [fetchState, setFetchState] = useState({
    key: '',
    products: [],
    pagination: { total: 0, page: 1, totalPages: 1 },
    error: '',
  });

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/auth/vendors')])
      .then(([catRes, venRes]) => {
        setCategories(catRes.data.categories || []);
        setVendors(venRes.data.vendors || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get('/products', {
        params: {
          search: activeSearch,
          category: activeCategory,
          vendor: activeVendor,
          sort: activeSort,
          page: activePage,
          limit: 8,
        },
      })
      .then((res) => {
        if (!active) return;
        setFetchState({
          key: queryKey,
          products: res.data.products || [],
          pagination: res.data.pagination || { total: 0, page: 1, totalPages: 1 },
          error: '',
        });
      })
      .catch((err) => {
        if (!active) return;
        setFetchState({
          key: queryKey,
          products: [],
          pagination: { total: 0, page: 1, totalPages: 1 },
          error: err.response?.data?.message || 'Failed to load products.',
        });
      });

    return () => {
      active = false;
    };
  }, [queryKey, activeSearch, activeCategory, activeVendor, activeSort, activePage]);

  const loading = fetchState.key !== queryKey;
  const { products, pagination, error } = fetchState;

  function updateFilters(updates) {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === 'all') {
        next.delete(key);
      } else {
        next.set(key, String(val));
      }
    });
    if (!('page' in updates)) {
      next.set('page', '1');
    }
    setSearchParams(next);
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    updateFilters({ search: searchDraft.trim() });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Marketplace Catalogue</h1>
          <p className="text-sm text-slate-500">
            {pagination.total} {pagination.total === 1 ? 'item' : 'items'} from verified Nigerian SMEs
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <input
              type="text"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search products or stores..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none sm:w-52"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Search
            </button>
          </form>

          <select
            value={activeCategory}
            onChange={(e) => updateFilters({ category: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.category_name}
              </option>
            ))}
          </select>

          <select
            value={activeVendor}
            onChange={(e) => updateFilters({ vendor: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="all">All SME Vendors</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.store_name || v.full_name}
              </option>
            ))}
          </select>

          <select
            value={activeSort}
            onChange={(e) => updateFilters({ sort: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="popular">Best Selling</option>
          </select>
        </div>
      </div>

      {loading && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
          {error}
        </div>
      )}

      {!loading && !error && products.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-800">No products match your filters</p>
          <p className="mt-1 text-sm text-slate-500">Try clearing your search or selecting another vendor/category.</p>
          <button
            type="button"
            onClick={() => {
              setSearchDraft('');
              setSearchParams({});
            }}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Reset Filters
          </button>
        </div>
      )}

      {!loading && !error && products.length > 0 && (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={activePage <= 1}
                onClick={() => updateFilters({ page: activePage - 1 })}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-3 text-sm text-slate-600">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={activePage >= pagination.totalPages}
                onClick={() => updateFilters({ page: activePage + 1 })}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
