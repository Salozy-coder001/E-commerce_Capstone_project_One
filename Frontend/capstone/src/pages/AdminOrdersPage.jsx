import { useEffect, useState } from 'react';
import AdminNav from '../components/AdminNav';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useStore';
import api, { formatCurrency } from '../services/api';

const ORDER_STATUSES = [
  { value: 'pending', label: 'Order Placed' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
];

export default function AdminOrdersPage() {
  const { user } = useAuth();
  const isVendor = user?.role === 'vendor';

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/orders')
      .then((res) => {
        if (active) setOrders(res.data.orders || []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load orders.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleStatusChange(orderId, status) {
    setUpdatingId(orderId);
    setError('');
    try {
      const { data } = await api.put(`/orders/status/${orderId}`, { status });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update order status.');
    } finally {
      setUpdatingId(null);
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

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No customer orders found yet.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold text-slate-900">Order #{order.id}</span>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {order.customer_name} ({order.customer_email}) &bull;{' '}
                    {new Date(order.order_date).toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Delivery: {order.delivery_city} &mdash; {order.shipping_address}
                    {order.phone ? ` • Phone: ${order.phone}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="block text-lg font-extrabold text-slate-900">
                      {formatCurrency(isVendor ? order.vendor_subtotal : order.total_amount)}
                    </span>
                    {isVendor && (
                      <span className="block text-[11px] text-slate-400">Your store subtotal</span>
                    )}
                  </div>
                  <select
                    disabled={updatingId === order.id}
                    value={order.status}
                    onChange={(e) => handleStatusChange(order.id, e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-600 focus:outline-none"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(order.items || []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      {item.product_name} &times; {item.quantity}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(item.quantity * item.unit_price)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
