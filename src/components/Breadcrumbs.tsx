import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

export function Breadcrumbs({
  items,
}: {
  items: Array<{ label: string; to?: string }>;
}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
      <Link to="/" className="inline-flex items-center gap-1 hover:text-[#77BEFF] transition">
        <Home className="w-3.5 h-3.5" /> Home
      </Link>
      {items.map((it, idx) => (
        <span key={idx} className="inline-flex items-center gap-1.5">
          <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
          {it.to ? (
            <Link to={it.to} className="hover:text-[#77BEFF] transition">
              {it.label}
            </Link>
          ) : (
            <span className="text-slate-200 font-medium">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
