import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <p>
          <span className="font-semibold text-slate-800">NaijaMarket</span> &mdash; AI-Powered Multi-Vendor Marketplace for Nigerian SMEs (TECH4YOUTH Capstone)
        </p>
        <div className="flex items-center gap-5">
          <Link to="/products" className="hover:text-emerald-700">
            Catalogue
          </Link>
          <Link to="/cart" className="hover:text-emerald-700">
            Cart
          </Link>
          <Link to="/orders" className="hover:text-emerald-700">
            Track Orders
          </Link>
        </div>
      </div>
    </footer>
  );
}
