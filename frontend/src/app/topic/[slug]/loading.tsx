export default function CategoryLoading() {
  return (
    <div className="min-h-screen bg-white animate-pulse">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          <div className="h-8 bg-slate-200 rounded w-56" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-4 border-b border-slate-100 pb-5">
              <div className="w-32 h-24 bg-slate-200 rounded shrink-0" />
              <div className="flex-1 space-y-2.5">
                <div className="h-3 bg-slate-200 rounded w-24" />
                <div className="h-5 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-200 rounded w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="lg:col-span-4 space-y-6">
          <div className="h-[400px] bg-slate-200" />
          <div className="h-[500px] bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
