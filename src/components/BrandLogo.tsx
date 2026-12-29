export function BrandLogo({
  logoUrl,
  brandName = 'DEVELOP WITH AMAN',
  size = 'md',
}: {
  logoUrl?: string;
  brandName?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`${brandName} Logo`}
        className={`${dim} rounded-xl object-cover border border-sky-400/30 shadow-md`}
      />
    );
  }

  return (
    <div
      className={`${dim} rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-emerald-500 p-[1.5px] shadow-lg shadow-sky-500/20 shrink-0`}
      aria-hidden="true"
    >
      <div className="w-full h-full rounded-[10px] bg-slate-950 flex items-center justify-center">
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path
            d="M18 4L30 11V25L18 32L6 25V11L18 4Z"
            stroke="url(#dwaGrad)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M12.5 22L18 11.5L23.5 22M14.5 18.5H21.5"
            stroke="#F8FAFC"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <defs>
            <linearGradient id="dwaGrad" x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
              <stop stopColor="#38BDF8" />
              <stop offset="0.55" stopColor="#6366F1" />
              <stop offset="1" stopColor="#10B981" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
}
