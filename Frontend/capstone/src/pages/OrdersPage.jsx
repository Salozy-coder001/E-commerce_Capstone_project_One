import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import OrderProgressTracker from '../components/OrderProgressTracker';
import StatusBadge from '../components/StatusBadge';
import api, { formatCurrency, resolveImageUrl } from '../services/api';

export default function OrdersPage() {
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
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

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-700 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Order History &amp; Real-Time Tracking</h1>
        <p className="text-sm text-slate-500">Follow every stage from placement to delivery.</p>
      </div>

      {location.state?.orderSuccess && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-800">
          Your order was placed successfully! Track your delivery progress below.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!error && orders.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <p className="text-lg font-semibold text-slate-900">No orders yet</p>
          <p className="mt-1 text-sm text-slate-500">Once you place an order, you can track it live here.</p>
          <Link
            to="/products"
            className="mt-5 inline-block rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <div key={order.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-sm font-bold text-slate-900">Order #{order.id}</p>
                  <p className="text-xs text-slate-500">
                    Placed {new Date(order.order_date).toLocaleDateString()} &bull; {order.delivery_city} ({order.shipping_address})
                  </p>
                  {order.estimated_delivery_date && (
                    <p className="mt-0.5 text-xs font-medium text-emerald-700">
                      Estimated Delivery: {new Date(order.estimated_delivery_date).toLocaleDateString()} (Delivery Fee: {formatCurrency(order.delivery_fee)})
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <StatusBadge status={order.status} />
                  <span className="text-base font-bold text-slate-900">
                    {formatCurrency(order.total_amount)}
                  </span>
                </div>
              </div>

              <OrderProgressTracker status={order.status} />

              <div className="mt-2 divide-y divide-slate-100">
                {(order.items || []).map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveImageUrl(item.image)}
                        alt={item.product_name}
                        className="h-12 w-12 rounded-lg bg-slate-100 object-cover"
                      />
                      <div>
                        <p className="font-medium text-slate-900">{item.product_name}</p>
                        <p className="text-xs text-slate-500">
                          {item.vendor_store} &bull; {item.quantity} &times; {formatCurrency(item.unit_price)}
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold text-slate-800">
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
