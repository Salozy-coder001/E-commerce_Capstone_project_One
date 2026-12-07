import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useCart } from '../hooks/useStore';
import api, { formatCurrency } from '../services/api';

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items, totalAmount, clearLocalCart } = useCart();
  const navigate = useNavigate();

  const [zones, setZones] = useState([]);
  const [selectedCity, setSelectedCity] = useState('Lagos');
  const [shippingAddress, setShippingAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/orders/delivery-zones')
      .then((res) => {
        const list = res.data.zones || [];
        setZones(list);
        if (list.length > 0) setSelectedCity(list[0].city);
      })
      .catch(() => {});
  }, []);

  const activeZone = zones.find((z) => z.city === selectedCity) || {
    city: selectedCity,
    fee: 2500,
    estimatedDate: '',
    label: `${selectedCity} Standard Delivery`,
  };
  const grandTotal = Number(totalAmount) + Number(activeZone.fee || 0);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!shippingAddress.trim()) {
      setError('Please enter your delivery street address.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await api.post('/orders', {
        delivery_city: selectedCity,
        shipping_address: shippingAddress.trim(),
        phone: phone.trim(),
      });
      clearLocalCart();
      navigate('/orders', { state: { orderSuccess: true } });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Nothing to checkout</h1>
        <p className="mt-1 text-sm text-slate-500">Your shopping cart is currently empty.</p>
        <Link
          to="/products"
          className="mt-5 inline-block rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Shop Products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
      >
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Checkout &amp; Location Delivery</h1>
          <p className="text-sm text-slate-500">
            Select your Nigerian city for automatic delivery fee and ETA calculation.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Full Name</label>
            <input
              type="text"
              value={user?.full_name || ''}
              disabled
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Delivery City *</label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            >
              {(zones.length > 0 ? zones : [{ city: 'Lagos', label: 'Lagos Metro (1-2 days)', fee: 2500 }]).map((z) => (
                <option key={z.city} value={z.city}>
                  {z.label} — {formatCurrency(z.fee)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +234 803 000 0000"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        {activeZone.estimatedDate && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Estimated delivery to <strong>{activeZone.city}</strong>: by{' '}
            <strong>{new Date(activeZone.estimatedDate).toLocaleDateString()}</strong> ({activeZone.minDays}–{activeZone.maxDays} days)
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">Street Address *</label>
          <textarea
            rows={3}
            required
            value={shippingAddress}
            onChange={(e) => setShippingAddress(e.target.value)}
            placeholder="House number, street name, landmark"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
        >
          {submitting ? 'Placing Order...' : `Place Order (${formatCurrency(grandTotal)})`}
        </button>
      </form>

      <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Order Summary</h2>
        <ul className="mt-4 divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <p className="font-medium text-slate-800">{item.product_name}</p>
                <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
              </div>
              <span className="font-semibold text-slate-900">{formatCurrency(item.subtotal)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatCurrency(totalAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery ({activeZone.city})</span>
            <span>{formatCurrency(activeZone.fee)}</span>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-base font-bold text-slate-900">
          <span>Grand Total</span>
          <span className="text-emerald-700">{formatCurrency(grandTotal)}</span>
        </div>
      </div>
    </div>
  );
}
