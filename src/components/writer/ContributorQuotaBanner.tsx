'use client';

import React, { useEffect, useState } from 'react';
import { Clock, AlertTriangle, CheckCircle2, Info, Lock } from 'lucide-react';
import type { UserProfile } from '@/components/auth/AuthContext';
import type { WriterQuotaStatus } from '@/lib/writerQuota';

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function getCountdownParts(targetIso: string | null | undefined, nowMs: number): CountdownParts {
  if (!targetIso) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: false };
  }
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: false };
  }
  const diff = Math.max(0, targetMs - nowMs);
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, expired: false };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export const ContributorQuotaBanner: React.FC<{
  user: UserProfile | null;
  compact?: boolean;
  variant?: 'sidebar' | 'banner';
  onQuotaLoaded?: (quota: WriterQuotaStatus) => void;
}> = ({ user, compact = false, variant = 'banner', onQuotaLoaded }) => {
  const [liveQuota, setLiveQuota] = useState<WriterQuotaStatus | null>(user?.quota || null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Sync from user prop if changed
  useEffect(() => {
    if (user?.quota) {
      setLiveQuota(user.quota);
    }
  }, [user?.quota]);

  // Refresh latest quota state from /api/auth/me on mount and when user profile/article updates
  useEffect(() => {
    if (!user || (user.role !== 'writer' && user.role !== 'writter')) return;
    let active = true;
    const refreshQuota = () => {
      fetch('/api/auth/me', { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (!active) return;
          if (data?.authenticated && data?.user?.quota) {
            setLiveQuota(data.user.quota);
            onQuotaLoaded?.(data.user.quota);
          }
        })
        .catch(() => {});
    };
    refreshQuota();
    window.addEventListener('entrepreneur_user_updated', refreshQuota);
    return () => {
      active = false;
      window.removeEventListener('entrepreneur_user_updated', refreshQuota);
    };
  }, [user?.email, user?.role]);

  // Live 1-second countdown ticker for Contributors
  useEffect(() => {
    if (!liveQuota || liveQuota.writerType !== 'contributor' || liveQuota.isOnHold) return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [liveQuota?.writerType, liveQuota?.isOnHold]);

  if (!user || (user.role !== 'writer' && user.role !== 'writter')) {
    return null;
  }

  const writerType = liveQuota?.writerType || user.writerType || 'staff';

  // Staff writers have unlimited publishing access with no dashboard banner
  if (writerType === 'staff') {
    return null;
  }

  // Contributor Account (On Hold OR Active Countdown)
  const isOnHold = Boolean(liveQuota?.isOnHold ?? user.accountHold);
  const target = liveQuota?.weekEndsAt;
  const countdown = getCountdownParts(target, nowMs);
  const weeklySubmitted = liveQuota?.weeklySubmitted ?? 0;
  const weeklyTarget = liveQuota?.weeklyTarget || 5;
  const remaining = Math.max(0, weeklyTarget - weeklySubmitted);
  const monthlySubmitted = liveQuota?.monthlySubmitted ?? weeklySubmitted;
  const monthlyTarget = liveQuota?.monthlyTarget || 20;
  const monthlyRemaining = Math.max(0, monthlyTarget - monthlySubmitted);
  const quotaMet = weeklySubmitted >= weeklyTarget;
  const progressPct = Math.min(100, Math.round((weeklySubmitted / weeklyTarget) * 100));
  const monthlyProgressPct = Math.min(100, Math.round((monthlySubmitted / monthlyTarget) * 100));

  const deadlineFormatted = target
    ? new Date(target).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Colombo',
      })
    : '';

  if (variant === 'sidebar') {
    const boxes = isOnHold
      ? [
          { val: '00', label: 'DAYS' },
          { val: '00', label: 'HOURS' },
          { val: '00', label: 'MINS' },
          { val: '00', label: 'SECS' },
        ]
      : [
          { val: pad2(countdown.days), label: 'DAYS' },
          { val: pad2(countdown.hours), label: 'HOURS' },
          { val: pad2(countdown.minutes), label: 'MINS' },
          { val: pad2(countdown.seconds), label: 'SECS' },
        ];

    return (
      <aside className="w-full bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs space-y-3">
        {/* Top 4-Box Countdown Row */}
        <div className="grid grid-cols-4 gap-2">
          {boxes.map((unit) => (
            <div
              key={unit.label}
              className="bg-slate-50/80 border border-slate-200/80 rounded-lg py-2.5 px-1 text-center"
            >
              <div className="font-mono font-extrabold text-base text-slate-900 leading-none tabular-nums">
                {unit.val}
              </div>
              <div className="text-[9px] font-bold tracking-wider text-slate-400 uppercase mt-1.5">
                {unit.label}
              </div>
            </div>
          ))}
        </div>

        {isOnHold && (
          <div className="rounded-lg border border-red-200 bg-red-50/90 p-3 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-red-700">
                ACCOUNT ON HOLD
              </div>
              <p className="text-[11px] text-red-700 mt-0.5 mb-0 leading-snug">
                Weekly 5-article quota missed. Submissions are paused until an Administrator lifts the hold.
              </p>
            </div>
          </div>
        )}

        {/* WEEKLY REQUIREMENT */}
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-3.5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              WEEKLY REQUIREMENT
            </span>
            <span className="text-[11px] font-bold text-slate-800">
              {weeklySubmitted}/{weeklyTarget} Articles
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                quotaMet ? 'bg-emerald-500' : 'bg-[#1642D0]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div
            className={`text-[11px] font-semibold mt-2 ${
              quotaMet ? 'text-emerald-600' : 'text-red-600'
            }`}
          >
            {quotaMet
              ? 'Weekly requirement completed'
              : `${remaining} more ${remaining === 1 ? 'article' : 'articles'} to submit`}
          </div>
        </div>

        {/* MONTHLY REQUIREMENT */}
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-3.5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              MONTHLY REQUIREMENT
            </span>
            <span className="text-[11px] font-bold text-slate-800">
              {monthlySubmitted} / {monthlyTarget} Submitted
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                monthlyRemaining === 0 ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
              style={{ width: `${monthlyProgressPct}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            {monthlyRemaining === 0
              ? 'Monthly requirement completed'
              : `${monthlyRemaining} more left this month`}
          </div>
        </div>

        {/* Contributor Policy & Requirements */}
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3.5">
          <div className="flex items-center gap-1.5 pb-2 mb-2 border-b border-slate-200/70">
            <Info className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span className="text-[11.5px] font-bold text-slate-800">
              Contributor Policy &amp; Requirements
            </span>
          </div>
          <ul className="space-y-1.5 pl-4 m-0 text-[11px] text-slate-600 leading-relaxed list-disc">
            <li>
              You must submit a minimum of <strong className="text-slate-800">{weeklyTarget} articles per week</strong> (Monday 12:00 AM – Sunday 11:59 PM).
            </li>
            <li>
              You must publish a minimum of <strong className="text-slate-800">{monthlyTarget} articles per month</strong> (every 30 days).
            </li>
            <li>
              If you fail to meet these minimums, your account will be <strong className="text-slate-800">automatically blocked</strong> and login/submissions will be suspended.
            </li>
          </ul>
        </div>
      </aside>
    );
  }

  if (isOnHold) {
    return (
      <div
        className={`w-full rounded-xl border border-red-300 bg-red-50/90 ${
          compact ? 'p-4 mb-4' : 'p-5 mb-6'
        } shadow-xs`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-300">
                  CONTRIBUTOR
                </span>
                <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-red-600 text-white">
                  ACCOUNT ON HOLD
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-red-900 my-0">
                Article Submission Locked — Weekly 5-Article Quota Missed
              </h3>
              <p className="text-xs text-red-700 mt-1 my-0 leading-relaxed">
                Your Contributor account did not reach the required 5 articles for the weekly cycle and has been placed on hold. You cannot submit articles until an Administrator lifts the hold or switches your account to Staff Writer.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 bg-white border border-red-200 rounded-xl px-4 py-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-red-500">
                SUBMISSIONS PAUSED
              </div>
              <div className="font-mono font-bold text-sm text-red-700">
                00d : 00h : 00m : 00s
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full rounded-xl border ${
        quotaMet
          ? 'border-emerald-200 bg-emerald-50/50'
          : 'border-amber-200/90 bg-gradient-to-r from-amber-50/80 via-white to-slate-50'
      } ${compact ? 'p-4 mb-4' : 'p-5 mb-6'} shadow-xs`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Weekly Progress & Quota Message */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-300">
              CONTRIBUTOR
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                quotaMet
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-slate-900 text-white'
              }`}
            >
              {quotaMet && <CheckCircle2 className="w-3 h-3" />}
              <span>
                {weeklySubmitted}/{weeklyTarget} Articles
              </span>
            </span>
          </div>

          <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 my-0">
            {quotaMet
              ? 'Weekly Quota Complete! Your account is in good standing.'
              : `Submit ${remaining} more ${remaining === 1 ? 'article' : 'articles'} before the weekly deadline to avoid an account hold.`}
          </h3>

          {/* Progress Bar */}
          <div className="mt-2.5 max-w-md">
            <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  quotaMet ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Live Countdown Timer */}
        <div className="flex flex-col sm:items-end shrink-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Weekly Countdown</span>
            {deadlineFormatted && (
              <span className="text-slate-400 font-medium normal-case">
                • Ends {deadlineFormatted}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {[
              { val: pad2(countdown.days), label: 'DAYS' },
              { val: pad2(countdown.hours), label: 'HRS' },
              { val: pad2(countdown.minutes), label: 'MIN' },
              { val: pad2(countdown.seconds), label: 'SEC' },
            ].map((unit, idx) => (
              <React.Fragment key={unit.label}>
                <div className="bg-white border border-slate-200/90 rounded-lg px-2.5 py-1.5 min-w-[50px] text-center shadow-2xs">
                  <div className="font-mono font-extrabold text-sm sm:text-base text-slate-900 leading-none tabular-nums">
                    {unit.val}
                  </div>
                  <div className="text-[8.5px] font-bold tracking-wider text-slate-400 mt-1">
                    {unit.label}
                  </div>
                </div>
                {idx < 3 && (
                  <span className="font-mono font-bold text-slate-400 text-sm">:</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
