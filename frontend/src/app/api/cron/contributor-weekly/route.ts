import { NextResponse } from 'next/server';
import { runContributorWeeklySchedulerTick } from '@/lib/contributorAutomation';

declare global {
  var _contributorCronInFlight: Promise<any> | null | undefined;
  var _contributorCronLastRunMs: number | undefined;
}

async function executeScheduledTick(force = false) {
  if (globalThis._contributorCronInFlight) {
    return globalThis._contributorCronInFlight;
  }
  const nowMs = Date.now();
  if (!force && globalThis._contributorCronLastRunMs && nowMs - globalThis._contributorCronLastRunMs < 15000) {
    return {
      success: true,
      throttled: true,
      ranAt: new Date(globalThis._contributorCronLastRunMs).toISOString(),
    };
  }

  const job = runContributorWeeklySchedulerTick()
    .then((res) => {
      globalThis._contributorCronLastRunMs = Date.now();
      return res;
    })
    .finally(() => {
      globalThis._contributorCronInFlight = null;
    });

  globalThis._contributorCronInFlight = job;
  return job;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const force = searchParams.get('force') === 'true';
    const result = await executeScheduledTick(force);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Contributor weekly scheduler failed' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    let force = false;
    try {
      const body = await request.json();
      force = Boolean(body?.force);
    } catch {}
    const result = await executeScheduledTick(force);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Contributor weekly scheduler failed' },
      { status: 500 }
    );
  }
}
