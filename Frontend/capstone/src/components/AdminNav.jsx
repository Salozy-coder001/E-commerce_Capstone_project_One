import { NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useStore';

export default function AdminNav() {
  const { user } = useAuth();
  const isVendor = user?.role === 'vendor';

  const tabClass = ({ isActive }) =>
    `rounded-xl px-4 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-emerald-700 text-white shadow-sm'
        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
    }`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isVendor ? `${user.store_name || 'Vendor'} Portal` : 'Marketplace Admin Workspace'}
        </h1>
        <p className="text-sm text-slate-500">
          {isVendor
            ? 'Manage your store products, monitor stock predictions, and fulfill customer orders.'
            : 'Supervise all SME vendors, track marketplace analytics, and oversee orders.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <NavLink to="/admin" end className={tabClass}>
          Analytics &amp; Inventory
        </NavLink>
        <NavLink to="/admin/products" className={tabClass}>
          {isVendor ? 'My Products' : 'All Products'}
        </NavLink>
        <NavLink to="/admin/orders" className={tabClass}>
          {isVendor ? 'Store Orders' : 'All Orders'}
        </NavLink>
      </div>
    </div>
  );
}
