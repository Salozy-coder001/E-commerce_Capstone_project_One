const STEPS = [
  { key: 'pending', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export default function OrderProgressTracker({ status }) {
  const currentIndex = Math.max(
    0,
    STEPS.findIndex((s) => s.key === status)
  );

  return (
    <div className="my-4 rounded-2xl bg-slate-50 p-4">
      <div className="relative flex items-center justify-between">
        <div className="absolute left-0 top-4 h-1 w-full rounded-full bg-slate-200" />
        <div
          className="absolute left-0 top-4 h-1 rounded-full bg-emerald-500 transition-all duration-500"
          style={{ width: `${(currentIndex / (STEPS.length - 1)) * 100}%` }}
        />

        {STEPS.map((step, index) => {
          const completed = index <= currentIndex;
          const active = index === currentIndex;

          return (
            <div key={step.key} className="relative z-10 flex flex-col items-center text-center">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
                  completed
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : 'border-slate-300 bg-white text-slate-400'
                } ${active ? 'ring-4 ring-emerald-100' : ''}`}
              >
                {completed ? '✓' : index + 1}
              </div>
              <span
                className={`mt-2 max-w-[78px] text-[11px] font-semibold leading-tight ${
                  completed ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
