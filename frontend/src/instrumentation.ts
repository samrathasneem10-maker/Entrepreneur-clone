declare global {
  var _contributorQuotaIntervalStarted: boolean | undefined;
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  // On Vercel, /api/cron/contributor-weekly handles scheduled execution via vercel.json.
  // Locally / on long-running Node servers, run the contributor quota check every 1 minute.
  if (process.env.VERCEL) return;
  if (globalThis._contributorQuotaIntervalStarted) return;
  globalThis._contributorQuotaIntervalStarted = true;

  const { runContributorWeeklySchedulerTick } = await import('@/lib/contributorAutomation');

  const timer = setInterval(() => {
    runContributorWeeklySchedulerTick().catch((err) => {
      console.error('[ContributorQuotaJob] 1-minute tick failed:', err?.message || err);
    });
  }, 60 * 1000);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}
