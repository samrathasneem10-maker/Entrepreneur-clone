import { Header } from '@/layouts/Header';

export default function ArticleLoading() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 body-zoom-out animate-pulse grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-5">
          <div className="h-4 bg-slate-200 rounded w-28" />
          <div className="h-10 bg-slate-200 rounded w-5/6" />
          <div className="h-4 bg-slate-200 rounded w-48" />
          <div className="h-80 bg-slate-200 rounded-lg" />
          <div className="space-y-3 pt-4">
            <div className="h-4 bg-slate-200 rounded w-full" />
            <div className="h-4 bg-slate-200 rounded w-11/12" />
            <div className="h-4 bg-slate-200 rounded w-4/5" />
          </div>
        </div>
        <div className="lg:col-span-4 space-y-6">
          <div className="h-64 bg-slate-200 rounded-lg" />
          <div className="h-64 bg-slate-200 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
