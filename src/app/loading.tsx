export default function HomeLoading() {
  return (
    <div className="min-h-screen bg-white animate-pulse">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-80 bg-slate-200 rounded-lg" />
          <div className="lg:col-span-4 space-y-4">
            <div className="h-24 bg-slate-200 rounded-lg" />
            <div className="h-24 bg-slate-200 rounded-lg" />
            <div className="h-24 bg-slate-200 rounded-lg" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-3">
              <div className="h-44 bg-slate-200 rounded-lg" />
              <div className="h-4 bg-slate-200 rounded w-3/4" />
              <div className="h-3 bg-slate-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
