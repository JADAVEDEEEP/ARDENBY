// Shown instantly while the next route loads, so a click never feels dead.
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="min-h-[70vh]">
      <div className="fixed inset-x-0 top-0 z-[10001] h-[3px] overflow-hidden bg-transparent">
        <div className="route-progress h-full w-1/3 bg-[#E10600]" />
      </div>
      <div className="mx-auto max-w-6xl animate-pulse px-4 py-8">
        <div className="mb-6 h-6 w-40 rounded-[8px] bg-[#EDEDED]" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i}>
              <div className="aspect-[3/4] rounded-[16px] bg-[#EDEDED]" />
              <div className="mt-3 h-4 w-3/4 rounded-[8px] bg-[#EDEDED]" />
              <div className="mt-2 h-4 w-1/3 rounded-[8px] bg-[#EDEDED]" />
            </div>
          ))}
        </div>
      </div>
      <style>{`
        @keyframes route-progress { 0% { transform: translateX(-100%); } 100% { transform: translateX(400%); } }
        .route-progress { animation: route-progress 1s ease-in-out infinite; }
      `}</style>
    </div>
  );
}
