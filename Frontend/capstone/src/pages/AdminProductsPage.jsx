import { useEffect, useState } from 'react';
import AdminNav from '../components/AdminNav';
import { useAuth } from '../hooks/useStore';
import api, { formatCurrency, resolveImageUrl } from '../services/api';

const EMPTY_FORM = {
  product_name: '',
  description: '',
  price: '',
  stock_quantity: '',
  category_id: '',
  imageUrl: '',
  is_featured: false,
};

export default function AdminProductsPage() {
  const { user } = useAuth();
  const isVendor = user?.role === 'vendor';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [newCategory, setNewCategory] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function refreshList() {
    const [prodRes, catRes] = await Promise.all([
      api.get('/products', { params: { limit: 50, ...(isVendor ? { mine: 'true' } : {}) } }),
      api.get('/categories'),
    ]);
    const prods = prodRes.data.products || [];
    const cats = catRes.data.categories || [];
    setProducts(prods);
    setCategories(cats);
    if (cats.length > 0) {
      setForm((prev) => (prev.category_id ? prev : { ...prev, category_id: String(cats[0].id) }));
    }
    return cats;
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/products', { params: { limit: 50, ...(isVendor ? { mine: 'true' } : {}) } }),
      api.get('/categories'),
    ])
      .then(([prodRes, catRes]) => {
        if (!active) return;
        const cats = catRes.data.categories || [];
        setProducts(prodRes.data.products || []);
        setCategories(cats);
        if (cats.length > 0) {
          setForm((prev) => (prev.category_id ? prev : { ...prev, category_id: String(cats[0].id) }));
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load products.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isVendor]);

  function resetForm() {
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0] ? String(categories[0].id) : '',
    });
    setImageFile(null);
    setEditingId(null);
  }

  function startEdit(product) {
    setEditingId(product.id);
    setForm({
      product_name: product.product_name,
      description: product.description || '',
      price: String(product.price),
      stock_quantity: String(product.stock_quantity),
      category_id: String(product.category_id),
      imageUrl: product.image && product.image.startsWith('http') ? product.image : '',
      is_featured: Boolean(product.is_featured),
    });
    setImageFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');

    try {
      const payload = new FormData();
      payload.append('product_name', form.product_name.trim());
      payload.append('description', form.description.trim());
      payload.append('price', form.price);
      payload.append('stock_quantity', form.stock_quantity);
      payload.append('category_id', form.category_id);
      payload.append('is_featured', form.is_featured ? 'true' : 'false');
      if (imageFile) {
        payload.append('image', imageFile);
      } else if (form.imageUrl.trim()) {
        payload.append('image', form.imageUrl.trim());
      }

      if (editingId) {
        await api.put(`/products/${editingId}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setFeedback('Product updated successfully.');
      } else {
        await api.post('/products', payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setFeedback('Product created successfully.');
      }

      resetForm();
      await refreshList();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, name) {
    if (!window.confirm(`Delete "${name}"?`)) return;
    setError('');
    setFeedback('');
    try {
      await api.delete(`/products/${id}`);
      setFeedback('Product deleted.');
      await refreshList();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete product.');
    }
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCategory.trim()) return;
    setError('');
    try {
      const { data } = await api.post('/categories', { category_name: newCategory.trim() });
      setNewCategory('');
      await refreshList();
      setForm((prev) => ({ ...prev, category_id: String(data.category.id) }));
      setFeedback(`Category "${data.category.category_name}" added.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create category.');
    }
  }

  return (
    <div className="space-y-6">
      <AdminNav />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSaveProduct}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? `Edit Product #${editingId}` : 'Add New Product'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Product Name *</label>
              <input
                type="text"
                required
                value={form.product_name}
                onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Category *</label>
              <select
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.category_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Price (₦) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Stock Quantity *</label>
              <input
                type="number"
                min="0"
                required
                value={form.stock_quantity}
                onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Upload Image (Multer)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="mt-1 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Or External Image URL</label>
              <input
                type="url"
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="https://..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Feature this product on the Home Page</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingId ? 'Update Product' : 'Create Product'}
          </button>
        </form>

        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Categories</h2>
          {!isVendor && (
            <form onSubmit={handleAddCategory} className="mt-4 flex gap-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="New category..."
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Add
              </button>
            </form>
          )}
          <ul className="mt-4 space-y-2 text-sm">
            {categories.map((cat) => (
              <li
                key={cat.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"
              >
                <span className="font-medium text-slate-800">{cat.category_name}</span>
                <span className="text-xs text-slate-500">{cat.product_count} items</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            {isVendor ? `My Store Products (${products.length})` : `All Marketplace Products (${products.length})`}
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading products...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Product</th>
                  <th className="px-6 py-3">Category</th>
                  {!isVendor && <th className="px-6 py-3">Vendor</th>}
                  <th className="px-6 py-3">Price</th>
                  <th className="px-6 py-3">Stock</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveImageUrl(p.image)}
                          alt={p.product_name}
                          className="h-10 w-10 rounded-lg bg-slate-100 object-cover"
                        />
                        <span className="font-semibold text-slate-900">{p.product_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-slate-600">{p.category_name}</td>
                    {!isVendor && <td className="px-6 py-3 text-slate-600">{p.vendor_store}</td>}
                    <td className="px-6 py-3 font-medium text-slate-900">{formatCurrency(p.price)}</td>
                    <td className="px-6 py-3 text-slate-600">{p.stock_quantity}</td>
                    <td className="px-6 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.product_name)}
                          className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
