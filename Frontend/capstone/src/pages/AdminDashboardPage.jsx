import { useEffect, useState } from 'react';
import AdminNav from '../components/AdminNav';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useStore';
import api, { formatCurrency, resolveImageUrl } from '../services/api';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/orders/admin/summary')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const maxDailyRevenue = Math.max(
    1,
    ...((data?.dailyRevenue || []).map((d) => Number(d.revenue || 0)))
  );

  return (
    <div className="space-y-6">
      <AdminNav />

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!loading && data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Revenue</p>
              <p className="mt-2 text-2xl font-extrabold text-emerald-700">
                {formatCurrency(data.summary.totalRevenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Orders</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{data.summary.totalOrders}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Products Listed</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{data.summary.totalProducts}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Customers</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{data.summary.totalCustomers}</p>
            </div>
            {user?.role === 'admin' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">SME Vendors</p>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">{data.summary.totalVendors}</p>
              </div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <h2 className="text-lg font-bold text-slate-900">Daily Revenue Trend (Last 14 Days)</h2>
              <p className="text-xs text-slate-500">Revenue and order volume across recent trading days</p>

              {data.dailyRevenue.length === 0 ? (
                <p className="mt-8 text-sm text-slate-500">No recent sales recorded in the last 14 days.</p>
              ) : (
                <div className="mt-6 flex h-52 items-end gap-3 overflow-x-auto pb-2">
                  {data.dailyRevenue.map((day) => {
                    const heightPct = Math.max(12, Math.round((Number(day.revenue) / maxDailyRevenue) * 100));
                    return (
                      <div key={day.day_date} className="flex min-w-[68px] flex-1 flex-col items-center">
                        <span className="mb-1 text-[11px] font-semibold text-slate-700">
                          {formatCurrency(day.revenue)}
                        </span>
                        <div className="flex h-36 w-full items-end justify-center rounded-xl bg-slate-50 px-2">
                          <div
                            className="w-full max-w-[44px] rounded-t-lg bg-emerald-600 transition-all"
                            style={{ height: `${heightPct}%` }}
                            title={`${day.day_label}: ${formatCurrency(day.revenue)} (${day.orders_count} orders)`}
                          />
                        </div>
                        <span className="mt-2 text-xs font-medium text-slate-500">{day.day_label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Orders by Status</h2>
              {data.ordersByStatus.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No orders placed yet.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.ordersByStatus.map((row) => (
                    <div key={row.status} className="flex items-center justify-between text-sm">
                      <StatusBadge status={row.status} />
                      <div className="text-right">
                        <span className="font-semibold text-slate-900">{row.count} order(s)</span>
                        <span className="ml-2 text-xs text-slate-500">{formatCurrency(row.revenue)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Best Selling Products</h2>
              <p className="text-xs text-slate-500">Top products ranked by units sold</p>
              {data.bestSellingProducts.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">No sales recorded yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {data.bestSellingProducts.map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={resolveImageUrl(item.image)}
                          alt={item.product_name}
                          className="h-10 w-10 rounded-lg bg-slate-100 object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{item.product_name}</p>
                          <p className="text-xs text-slate-500">{item.vendor_store}</p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right pl-2">
                        <p className="font-bold text-slate-900">{formatCurrency(item.revenue)}</p>
                        <p className="text-xs text-slate-500">{item.units_sold} sold</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Top Customers</h2>
              <p className="text-xs text-slate-500">Highest spending buyers</p>
              {data.topCustomers.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">No customer orders yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {data.topCustomers.map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{c.full_name}</p>
                        <p className="truncate text-xs text-slate-500">{c.email}</p>
                      </div>
                      <div className="shrink-0 text-right pl-2">
                        <p className="font-bold text-emerald-700">{formatCurrency(c.total_spent)}</p>
                        <p className="text-xs text-slate-500">{c.order_count} order(s)</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Inventory Prediction</h2>
              <p className="text-xs text-slate-500">Estimated runout from 14-day sales velocity</p>
              {data.inventoryPredictions.length === 0 ? (
                <p className="mt-6 text-sm text-emerald-700">All inventory levels look healthy.</p>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {data.inventoryPredictions.map((p) => (
                    <div key={p.id} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-amber-950">{p.product_name}</span>
                        <span className="font-bold text-rose-700">{p.stock_quantity} left</span>
                      </div>
                      <p className="mt-1 text-xs text-amber-900">
                        {p.stock_quantity === 0
                          ? 'Out of stock — restock immediately'
                          : p.estimated_days_left !== null
                            ? `Warning: Stock may run out in ~${p.estimated_days_left} day(s)`
                            : 'Low stock threshold reached (<= 5 units)'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
