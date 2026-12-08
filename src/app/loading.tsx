export default function HomeLoading() {
  return (
    <div className="min-h-screen bg-white animate-pulse">
      {/* Header + Category Bar + Red Bar */}
      <div className="h-16 border-b border-slate-200 bg-white" />
      <div className="hidden md:block h-10 border-b border-slate-200 bg-white" />
      <div className="h-9 bg-[#c61830]/80" />

      {/* 3-Column Hero Layout matching Homepage */}
      <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Latest */}
          <div className="lg:col-span-3 space-y-5">
            <div className="flex items-center justify-between">
              <div className="h-7 w-24 bg-slate-200 rounded" />
              <div className="h-5 w-16 bg-slate-200 rounded" />
            </div>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex gap-3 border-b border-slate-100 pb-4">
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-20 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-200 rounded" />
                  <div className="h-4 w-3/4 bg-slate-200 rounded" />
                  <div className="h-2.5 w-24 bg-slate-200 rounded" />
                </div>
                <div className="w-20 h-16 bg-slate-200 rounded shrink-0" />
              </div>
            ))}
          </div>

          {/* Center Column: Featured Hero */}
          <div className="lg:col-span-5 flex flex-col items-center space-y-3">
            <div className="h-3 w-40 bg-slate-200 rounded" />
            <div className="h-8 w-5/6 bg-slate-200 rounded" />
            <div className="h-8 w-2/3 bg-slate-200 rounded" />
            <div className="h-3 w-32 bg-slate-200 rounded" />
            <div className="w-full h-80 sm:h-96 bg-slate-200 rounded mt-2" />
          </div>

          {/* Right Column: Top Card + List */}
          <div className="lg:col-span-4 space-y-5">
            <div className="space-y-2.5 border-b border-slate-100 pb-4">
              <div className="w-full h-44 bg-slate-200 rounded" />
              <div className="h-3 w-32 bg-slate-200 rounded" />
              <div className="h-5 w-full bg-slate-200 rounded" />
              <div className="h-3 w-28 bg-slate-200 rounded" />
            </div>
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex gap-3 border-b border-slate-100 pb-4">
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-200 rounded" />
                  <div className="h-2.5 w-24 bg-slate-200 rounded" />
                </div>
                <div className="w-20 h-16 bg-slate-200 rounded shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
