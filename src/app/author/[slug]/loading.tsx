export default function AuthorLoading() {
  return (
    <div className="min-h-screen bg-white animate-pulse">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex items-center gap-5 border-b border-slate-200 pb-6">
          <div className="w-20 h-20 rounded-full bg-slate-200 shrink-0" />
          <div className="space-y-2.5 flex-1">
            <div className="h-6 bg-slate-200 rounded w-48" />
            <div className="h-4 bg-slate-200 rounded w-2/3" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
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
