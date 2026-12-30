import { query } from '@/lib/db';
import {
  dispatchSingleEmail,
  EmailConfig,
  getNewsletterEmailConfig,
} from '@/lib/newsletterAutomation';
import {
  ColomboWeekWindow,
  countSubmittedArticlesInWindow,
  ensureWriterQuotaColumns,
  formatColomboDateTime,
  getColomboParts,
  getColomboWeekWindow,
  getPreviousColomboWeekWindow,
  normalizeAccountStatus,
  normalizeUserRole,
  normalizeWriterType,
  syncContributorWeeklyRecordCount,
  WEEKLY_CONTRIBUTOR_QUOTA,
} from '@/lib/writerQuota';

export type EmailDispatcherFn = (
  config: EmailConfig,
  params: { to: string; subject: string; html: string; text: string }
) => Promise<{ success: boolean; messageId?: string; error?: string }>;

export interface ContributorTickResult {
  success: boolean;
  ranAt: string;
  weekKey: string;
  previousWeekKey: string;
  checkedContributors: number;
  remindersSent: number;
  completionsSent: number;
  deadlineChecksMarked: number;
  accountsAutoBlocked: number;
  blockingEmailsSent: number;
  emailErrors: Array<{ email: string; type: string; error: string }>;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapUnitedStatesTodayEmailHtml(heading: string, badgeLabel: string, badgeColor: string, bodyParagraphsHtml: string): string {
  const siteUrl = String(process.env.NEXT_PUBLIC_SITE_URL || 'https://unitedstatestoday.com').replace(/\/+$/, '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f5f7;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="background-color:#0f172a;padding:20px 28px;border-bottom:3px solid #c61830;">
              <div style="font-family:Georgia,serif;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:0.3px;">
                United States Today
              </div>
              <div style="margin-top:6px;">
                <span style="display:inline-block;padding:3px 9px;border-radius:4px;background-color:${badgeColor};color:#ffffff;font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;">
                  ${escapeHtml(badgeLabel)}
                </span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 16px 0;font-family:Georgia,serif;font-size:20px;line-height:1.35;color:#111827;">
                ${escapeHtml(heading)}
              </h1>
              <div style="font-size:14px;line-height:1.65;color:#374151;">
                ${bodyParagraphsHtml}
              </div>
              <div style="margin-top:24px;padding-top:18px;border-top:1px solid #e5e7eb;">
                <a href="${siteUrl}/writer/dashboard" style="display:inline-block;padding:10px 18px;background-color:#111827;color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;border-radius:6px;letter-spacing:0.4px;">
                  Open Contributor Dashboard &raquo;
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f9fafb;padding:14px 28px;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;">
              United States Today &bull; Editorial Operations (Monday 12:00 AM – Sunday 11:59 PM IST / Asia/Colombo)
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWeeklyReminderEmail(submittedCount: number, targetCount: number = WEEKLY_CONTRIBUTOR_QUOTA, weekLabel?: string) {
  const remaining = Math.max(1, targetCount - submittedCount);
  const subject = `Weekly Article Submission Reminder – ${submittedCount}/${targetCount} Completed`;
  const articleWord = remaining === 1 ? 'article' : 'articles';

  const text = [
    'Hello Contributor,',
    '',
    `You have submitted ${submittedCount} out of the required ${targetCount} articles for this week.`,
    '',
    `You still need to submit ${remaining} more ${articleWord} before Sunday at 11:59 PM.`,
    '',
    'Please complete your weekly submission requirement to avoid automatic account suspension.',
    '',
    'Thank you.',
  ].join('\n');

  const html = wrapUnitedStatesTodayEmailHtml(
    subject,
    'Weekly Deadline Reminder',
    '#d97706',
    `
      <p style="margin:0 0 12px 0;">Hello Contributor,</p>
      <p style="margin:0 0 12px 0;">
        You have submitted <strong>${submittedCount} out of the required ${targetCount} articles</strong> for this week${weekLabel ? ` (${escapeHtml(weekLabel)})` : ''}.
      </p>
      <p style="margin:0 0 12px 0;padding:12px 14px;background-color:#fffbeb;border-left:4px solid #d97706;border-radius:4px;color:#92400e;">
        You still need to submit <strong>${remaining} more ${articleWord}</strong> before <strong>Sunday at 11:59 PM</strong>.
      </p>
      <p style="margin:0 0 12px 0;">
        Please complete your weekly submission requirement to avoid automatic account suspension.
      </p>
      <p style="margin:0;">Thank you.</p>
    `
  );

  return { subject, text, html };
}

export function buildWeeklyCompletionEmail(targetCount: number = WEEKLY_CONTRIBUTOR_QUOTA, weekLabel?: string) {
  const subject = `Weekly Article Requirement Completed – ${targetCount}/${targetCount}`;
  const text = [
    'Congratulations!',
    '',
    `You have successfully completed your weekly requirement of ${targetCount} articles.`,
    '',
    'Your weekly submission requirement is now complete.',
  ].join('\n');

  const html = wrapUnitedStatesTodayEmailHtml(
    subject,
    'Quota Completed',
    '#059669',
    `
      <p style="margin:0 0 12px 0;"><strong>Congratulations!</strong></p>
      <p style="margin:0 0 12px 0;">
        You have successfully completed your weekly requirement of <strong>${targetCount} articles</strong>${weekLabel ? ` (${escapeHtml(weekLabel)})` : ''}.
      </p>
      <p style="margin:0;padding:12px 14px;background-color:#ecfdf5;border-left:4px solid #059669;border-radius:4px;color:#065f46;">
        Your weekly submission requirement is now complete. No further weekly reminders will be sent for this week.
      </p>
    `
  );

  return { subject, text, html };
}

export function buildAccountBlockedEmail(
  submittedCount: number,
  targetCount: number,
  weekLabel: string,
  blockedAt: Date
) {
  const subject = 'Contributor Account Blocked – Weekly Requirement Not Completed';
  const blockedAtStr = formatColomboDateTime(blockedAt);
  const text = [
    'Hello Contributor,',
    '',
    `Your Contributor account has been automatically blocked because you did not complete the required ${targetCount} articles for the weekly period (${weekLabel}).`,
    '',
    `Submitted Articles: ${submittedCount}/${targetCount}`,
    `Blocking Timestamp: ${blockedAtStr}`,
    `Reason: Weekly article submission requirement (${submittedCount}/${targetCount}) not completed before Sunday 11:59 PM.`,
    '',
    'You will not be able to log in or submit articles until the Administrator reviews and unblocks your account.',
    '',
    'Please contact the Administrator for assistance.',
  ].join('\n');

  const html = wrapUnitedStatesTodayEmailHtml(
    subject,
    'Account Blocked',
    '#dc2626',
    `
      <p style="margin:0 0 12px 0;">Hello Contributor,</p>
      <p style="margin:0 0 12px 0;">
        Your Contributor account has been automatically blocked because you did not complete the required <strong>${targetCount} articles</strong> for the weekly period (<strong>${escapeHtml(weekLabel)}</strong>).
      </p>
      <div style="margin:0 0 14px 0;padding:12px 14px;background-color:#fef2f2;border:1px solid #fecaca;border-radius:6px;color:#991b1b;font-size:13px;">
        <div><strong>Previous Week Count:</strong> ${submittedCount}/${targetCount} Articles</div>
        <div style="margin-top:4px;"><strong>Blocking Date:</strong> ${escapeHtml(blockedAtStr)}</div>
        <div style="margin-top:4px;"><strong>Reason:</strong> Weekly article requirement not completed before Sunday 11:59 PM</div>
      </div>
      <p style="margin:0 0 12px 0;">
        Your account access and article submissions are paused until an Administrator unblocks your account.
      </p>
      <p style="margin:0;">Please contact the Administrator for assistance.</p>
    `
  );

  return { subject, text, html };
}

function wasContributorTrackedInWeek(userRow: any, prevWeek: ColomboWeekWindow): boolean {
  const prevEndMs = prevWeek.weekEndExclusive.getTime();
  const createdAt = userRow.created_at ? new Date(userRow.created_at) : null;
  const quotaStart = userRow.quota_week_start ? new Date(userRow.quota_week_start) : null;
  const unblockedAt = userRow.unblocked_at ? new Date(userRow.unblocked_at) : null;

  if (unblockedAt && !Number.isNaN(unblockedAt.getTime()) && unblockedAt.getTime() >= prevEndMs) {
    return false;
  }
  if (quotaStart && !Number.isNaN(quotaStart.getTime()) && quotaStart.getTime() >= prevEndMs) {
    return false;
  }
  if (createdAt && !Number.isNaN(createdAt.getTime()) && createdAt.getTime() >= prevEndMs) {
    return false;
  }
  return true;
}

async function tryClaimAndSendCompletionEmail(
  userRow: any,
  weekWindow: ColomboWeekWindow,
  submittedCount: number,
  now: Date,
  emailConfig: EmailConfig,
  sendFn: EmailDispatcherFn
): Promise<{ sent: boolean; error?: string }> {
  const userId = Number(userRow.id);
  const email = String(userRow.email || '').trim().toLowerCase();
  if (!userId || !email) return { sent: false };

  await syncContributorWeeklyRecordCount(userRow, weekWindow, submittedCount);

  const claimRes: any = await query(
    `UPDATE contributor_weekly_records
     SET completion_sent_at = ?, submitted_count = ?
     WHERE user_id = ? AND week_key = ? AND completion_sent_at IS NULL`,
    [now, submittedCount, userId, weekWindow.weekKey]
  );

  if (!claimRes || Number(claimRes.affectedRows || 0) === 0) {
    return { sent: false };
  }

  const msg = buildWeeklyCompletionEmail(WEEKLY_CONTRIBUTOR_QUOTA, weekWindow.label);
  const sendRes = await sendFn(emailConfig, {
    to: email,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
  });

  if (!sendRes.success) {
    await query(
      `UPDATE contributor_weekly_records
       SET completion_sent_at = NULL
       WHERE user_id = ? AND week_key = ? AND completion_sent_at = ?`,
      [userId, weekWindow.weekKey, now]
    );
    return { sent: false, error: sendRes.error || 'Failed to send completion email' };
  }

  return { sent: true };
}

/**
 * Triggered immediately when a Contributor submits an article (pending_review / published).
 * Recounts weekly submissions and sends the 5/5 completion email immediately upon reaching 5.
 */
export async function handleContributorArticleSubmitted(
  userIdOrRow: number | string | any,
  options?: { now?: Date; sendEmailFn?: EmailDispatcherFn }
): Promise<{ weeklySubmitted: number; completionEmailSent: boolean; error?: string }> {
  await ensureWriterQuotaColumns();
  const now = options?.now || new Date();
  const sendFn: EmailDispatcherFn = options?.sendEmailFn || dispatchSingleEmail;

  let userRow: any = null;
  if (typeof userIdOrRow === 'object' && userIdOrRow !== null && userIdOrRow.email) {
    userRow = userIdOrRow;
  } else {
    const numericId = Number(String(userIdOrRow || '').replace(/^db-/, ''));
    if (!Number.isNaN(numericId) && numericId > 0) {
      const rows = await query<any[]>(
        'SELECT id, name, email, role, writer_type, account_hold, quota_week_start, account_status, writer_name, created_at FROM users WHERE id = ? LIMIT 1',
        [numericId]
      );
      userRow = rows?.[0] || null;
    }
  }

  if (!userRow) {
    return { weeklySubmitted: 0, completionEmailSent: false };
  }

  const role = normalizeUserRole(userRow.role);
  const writerType = normalizeWriterType(userRow.writer_type ?? userRow.writerType);
  if (role !== 'writer' || writerType !== 'contributor') {
    return { weeklySubmitted: 0, completionEmailSent: false };
  }
  if (normalizeAccountStatus(userRow.account_status) === 'blocked') {
    return { weeklySubmitted: 0, completionEmailSent: false };
  }

  const currentWeek = getColomboWeekWindow(now);
  const weeklySubmitted = await countSubmittedArticlesInWindow(
    userRow,
    currentWeek.weekStart,
    currentWeek.weekEndExclusive
  );

  await syncContributorWeeklyRecordCount(userRow, currentWeek, weeklySubmitted);

  if (weeklySubmitted >= WEEKLY_CONTRIBUTOR_QUOTA) {
    const emailConfig = await getNewsletterEmailConfig();
    const res = await tryClaimAndSendCompletionEmail(
      userRow,
      currentWeek,
      weeklySubmitted,
      now,
      emailConfig,
      sendFn
    );
    return {
      weeklySubmitted,
      completionEmailSent: res.sent,
      error: res.error,
    };
  }

  return { weeklySubmitted, completionEmailSent: false };
}

/**
 * Runs the automated weekly Contributor lifecycle checks in Asia/Colombo time:
 * 1. Monday 12:00 AM rollout: evaluate ended week -> auto-block if < 5/5 & send blocking email; reset new week to 0/5.
 * 2. Sunday 12:00 AM reminder: send reminder email once if submitted < 5 and not completed.
 * 3. Sunday 11:59 PM final deadline check: mark block_eligible = 1 if < 5, else 0.
 * 4. Catch up 5/5 completion emails if missed.
 * Blocked accounts remain blocked until Admin manually unblocks them.
 */
export async function runContributorWeeklySchedulerTick(options?: {
  now?: Date;
  onlyUserId?: number;
  sendEmailFn?: EmailDispatcherFn;
}): Promise<ContributorTickResult> {
  await ensureWriterQuotaColumns();
  const now = options?.now || new Date();
  const colomboNow = getColomboParts(now);
  const isSundayColombo = colomboNow.dayOfWeek === 0;
  const sendFn: EmailDispatcherFn = options?.sendEmailFn || dispatchSingleEmail;
  const currentWeek = getColomboWeekWindow(now);
  const prevWeek = getPreviousColomboWeekWindow(now);

  let sql = `
    SELECT id, name, email, role, writer_type, account_hold, quota_week_start,
           account_status, blocked_at, blocked_by, unblocked_at, unblocked_by,
           blocking_reason, last_week_submitted_count, writer_name, created_at
    FROM users
    WHERE LOWER(role) IN ('writer', 'writter', 'author', 'editor')
      AND LOWER(COALESCE(writer_type, 'staff')) = 'contributor'
  `;
  const params: any[] = [];
  if (options?.onlyUserId && !Number.isNaN(Number(options.onlyUserId))) {
    sql += ' AND id = ?';
    params.push(Number(options.onlyUserId));
  }

  const contributors = await query<any[]>(sql, params);
  const emailConfig = await getNewsletterEmailConfig();

  let checkedContributors = 0;
  let remindersSent = 0;
  let completionsSent = 0;
  let deadlineChecksMarked = 0;
  let accountsAutoBlocked = 0;
  let blockingEmailsSent = 0;
  const emailErrors: Array<{ email: string; type: string; error: string }> = [];

  for (const u of contributors || []) {
    checkedContributors += 1;
    const userId = Number(u.id);
    const email = String(u.email || '').trim().toLowerCase();
    if (!userId || !email) continue;

    const currentStatus = normalizeAccountStatus(u.account_status);

    // If already blocked by system-weekly-quota for prevWeek but blocking_email_sent_at is still NULL, catch up the email.
    if (currentStatus === 'blocked') {
      if (String(u.blocked_by || '') === 'system-weekly-quota') {
        const pendingEmailRows = await query<any[]>(
          `SELECT submitted_count, blocking_email_sent_at
           FROM contributor_weekly_records
           WHERE user_id = ? AND week_key = ? LIMIT 1`,
          [userId, prevWeek.weekKey]
        );
        const rec = pendingEmailRows?.[0];
        if (rec && !rec.blocking_email_sent_at) {
          const catchUpClaim: any = await query(
            `UPDATE contributor_weekly_records
             SET blocking_email_sent_at = ?
             WHERE user_id = ? AND week_key = ? AND blocking_email_sent_at IS NULL`,
            [now, userId, prevWeek.weekKey]
          );
          if (catchUpClaim && Number(catchUpClaim.affectedRows || 0) > 0) {
            const countForMail = Number(rec.submitted_count ?? u.last_week_submitted_count ?? 0);
            const blockMail = buildAccountBlockedEmail(
              countForMail,
              WEEKLY_CONTRIBUTOR_QUOTA,
              prevWeek.label,
              u.blocked_at ? new Date(u.blocked_at) : now
            );
            const sendRes = await sendFn(emailConfig, {
              to: email,
              subject: blockMail.subject,
              html: blockMail.html,
              text: blockMail.text,
            });
            if (sendRes.success) {
              blockingEmailsSent += 1;
            } else {
              await query(
                `UPDATE contributor_weekly_records
                 SET blocking_email_sent_at = NULL
                 WHERE user_id = ? AND week_key = ? AND blocking_email_sent_at = ?`,
                [userId, prevWeek.weekKey, now]
              );
              emailErrors.push({
                email,
                type: 'blocked_notification',
                error: sendRes.error || 'Failed to send blocking notification email',
              });
            }
          }
        }
      }
      continue;
    }

    // ------------------------------------------------------------------------
    // 1. Check previous finished week (runs on Monday 12:00 AM+ or any later day if missed)
    // ------------------------------------------------------------------------
    let stillActive = true;
    if (wasContributorTrackedInWeek(u, prevWeek)) {
      const existingPrevRows = await query<any[]>(
        'SELECT id, auto_blocked_at FROM contributor_weekly_records WHERE user_id = ? AND week_key = ? LIMIT 1',
        [userId, prevWeek.weekKey]
      );
      const alreadyEvaluatedBlock = Boolean(existingPrevRows?.[0]?.auto_blocked_at);

      if (!alreadyEvaluatedBlock) {
        const prevCount = await countSubmittedArticlesInWindow(
          u,
          prevWeek.weekStart,
          prevWeek.weekEndExclusive
        );
        await syncContributorWeeklyRecordCount(u, prevWeek, prevCount);

        const eligibleFlag = prevCount < WEEKLY_CONTRIBUTOR_QUOTA ? 1 : 0;
        await query(
          `UPDATE contributor_weekly_records
           SET deadline_checked_at = COALESCE(deadline_checked_at, ?),
               block_eligible = ?
           WHERE user_id = ? AND week_key = ?`,
          [now, eligibleFlag, userId, prevWeek.weekKey]
        );

        // Advance active tracking cycle start to new Monday 12:00 AM week boundary
        await query('UPDATE users SET quota_week_start = ? WHERE id = ?', [currentWeek.weekStart, userId]);

        if (prevCount < WEEKLY_CONTRIBUTOR_QUOTA) {
          const reason = `Weekly requirement not completed (${prevCount}/${WEEKLY_CONTRIBUTOR_QUOTA} articles submitted for ${prevWeek.label})`;
          const blockClaim: any = await query(
            `UPDATE contributor_weekly_records
             SET auto_blocked_at = ?, block_eligible = 1, blocking_reason = ?
             WHERE user_id = ? AND week_key = ? AND auto_blocked_at IS NULL`,
            [now, reason, userId, prevWeek.weekKey]
          );

          if (blockClaim && Number(blockClaim.affectedRows || 0) > 0) {
            await query(
              `UPDATE users
               SET account_status = 'blocked',
                   account_hold = 1,
                   blocked_at = ?,
                   blocked_by = 'system-weekly-quota',
                   blocking_reason = ?,
                   last_week_submitted_count = ?
               WHERE id = ? AND LOWER(COALESCE(account_status, 'active')) != 'blocked'`,
              [now, reason, prevCount, userId]
            );
            accountsAutoBlocked += 1;
            stillActive = false;

            // Initialize fresh 0/5 row for new week while previous week's history remains preserved
            const newWeekCount = await countSubmittedArticlesInWindow(
              u,
              currentWeek.weekStart,
              currentWeek.weekEndExclusive
            );
            await syncContributorWeeklyRecordCount(u, currentWeek, newWeekCount);

            // Claim and dispatch automatic blocking email safely
            const emailClaim: any = await query(
              `UPDATE contributor_weekly_records
               SET blocking_email_sent_at = ?
               WHERE user_id = ? AND week_key = ? AND blocking_email_sent_at IS NULL`,
              [now, userId, prevWeek.weekKey]
            );
            if (emailClaim && Number(emailClaim.affectedRows || 0) > 0) {
              const blockMail = buildAccountBlockedEmail(
                prevCount,
                WEEKLY_CONTRIBUTOR_QUOTA,
                prevWeek.label,
                now
              );
              const sendRes = await sendFn(emailConfig, {
                to: email,
                subject: blockMail.subject,
                html: blockMail.html,
                text: blockMail.text,
              });
              if (sendRes.success) {
                blockingEmailsSent += 1;
              } else {
                await query(
                  `UPDATE contributor_weekly_records
                   SET blocking_email_sent_at = NULL
                   WHERE user_id = ? AND week_key = ? AND blocking_email_sent_at = ?`,
                  [userId, prevWeek.weekKey, now]
                );
                emailErrors.push({
                  email,
                  type: 'blocked_notification',
                  error: sendRes.error || 'Failed to send blocking notification email',
                });
              }
            }
          }
        }
      }
    }

    if (!stillActive) {
      continue;
    }

    // ------------------------------------------------------------------------
    // 2. Current Week Counter Sync & Reset Handling
    // ------------------------------------------------------------------------
    const currentCount = await countSubmittedArticlesInWindow(
      u,
      currentWeek.weekStart,
      currentWeek.weekEndExclusive
    );
    await syncContributorWeeklyRecordCount(u, currentWeek, currentCount);

    // Ensure quota_week_start is initialized for active contributors
    if (!u.quota_week_start) {
      await query('UPDATE users SET quota_week_start = ? WHERE id = ?', [currentWeek.weekStart, userId]);
    }

    // ------------------------------------------------------------------------
    // 3. Fifth Article Completion Email (catch-up / safeguard)
    // ------------------------------------------------------------------------
    if (currentCount >= WEEKLY_CONTRIBUTOR_QUOTA) {
      const compRes = await tryClaimAndSendCompletionEmail(
        u,
        currentWeek,
        currentCount,
        now,
        emailConfig,
        sendFn
      );
      if (compRes.sent) {
        completionsSent += 1;
      } else if (compRes.error) {
        emailErrors.push({ email, type: 'completion_5_of_5', error: compRes.error });
      }
    }

    // ------------------------------------------------------------------------
    // 4. Saturday 11:59 PM (Asia/Colombo) Weekly Reminder Email
    // ------------------------------------------------------------------------
    if (
      now.getTime() >= currentWeek.sundayReminderStart.getTime() &&
      currentCount < WEEKLY_CONTRIBUTOR_QUOTA
    ) {
      const remClaim: any = await query(
        `UPDATE contributor_weekly_records
         SET reminder_sent_at = ?
         WHERE user_id = ? AND week_key = ? AND reminder_sent_at IS NULL AND completion_sent_at IS NULL`,
        [now, userId, currentWeek.weekKey]
      );

      if (remClaim && Number(remClaim.affectedRows || 0) > 0) {
        const remMail = buildWeeklyReminderEmail(currentCount, WEEKLY_CONTRIBUTOR_QUOTA, currentWeek.label);
        const sendRes = await sendFn(emailConfig, {
          to: email,
          subject: remMail.subject,
          html: remMail.html,
          text: remMail.text,
        });
        if (sendRes.success) {
          remindersSent += 1;
        } else {
          await query(
            `UPDATE contributor_weekly_records
             SET reminder_sent_at = NULL
             WHERE user_id = ? AND week_key = ? AND reminder_sent_at = ?`,
            [userId, currentWeek.weekKey, now]
          );
          emailErrors.push({
            email,
            type: 'sunday_reminder',
            error: sendRes.error || 'Failed to send Sunday reminder email',
          });
        }
      }
    }

    // ------------------------------------------------------------------------
    // 5. Sunday 11:59 PM (Asia/Colombo) Final Deadline: Auto-block & send blocking email on Sunday
    // ------------------------------------------------------------------------
    if (isSundayColombo && now.getTime() >= currentWeek.sundayDeadlineCheck.getTime()) {
      const eligible = currentCount < WEEKLY_CONTRIBUTOR_QUOTA ? 1 : 0;
      const dlRes: any = await query(
        `UPDATE contributor_weekly_records
         SET deadline_checked_at = ?,
             block_eligible = ?,
             submitted_count = ?
         WHERE user_id = ? AND week_key = ? AND deadline_checked_at IS NULL`,
        [now, eligible, currentCount, userId, currentWeek.weekKey]
      );
      if (dlRes && Number(dlRes.affectedRows || 0) > 0) {
        deadlineChecksMarked += 1;
      } else {
        await query(
          `UPDATE contributor_weekly_records
           SET block_eligible = ?, submitted_count = ?
           WHERE user_id = ? AND week_key = ?`,
          [eligible, currentCount, userId, currentWeek.weekKey]
        );
      }

      if (currentCount < WEEKLY_CONTRIBUTOR_QUOTA && wasContributorTrackedInWeek(u, currentWeek)) {
        const reason = `Weekly requirement not completed (${currentCount}/${WEEKLY_CONTRIBUTOR_QUOTA} articles submitted for ${currentWeek.label})`;
        const blockClaim: any = await query(
          `UPDATE contributor_weekly_records
           SET auto_blocked_at = ?, block_eligible = 1, blocking_reason = ?
           WHERE user_id = ? AND week_key = ? AND auto_blocked_at IS NULL`,
          [now, reason, userId, currentWeek.weekKey]
        );

        if (blockClaim && Number(blockClaim.affectedRows || 0) > 0) {
          await query(
            `UPDATE users
             SET account_status = 'blocked',
                 account_hold = 1,
                 blocked_at = ?,
                 blocked_by = 'system-weekly-quota',
                 blocking_reason = ?,
                 last_week_submitted_count = ?
             WHERE id = ? AND LOWER(COALESCE(account_status, 'active')) != 'blocked'`,
            [now, reason, currentCount, userId]
          );
          accountsAutoBlocked += 1;

          const emailClaim: any = await query(
            `UPDATE contributor_weekly_records
             SET blocking_email_sent_at = ?
             WHERE user_id = ? AND week_key = ? AND blocking_email_sent_at IS NULL`,
            [now, userId, currentWeek.weekKey]
          );
          if (emailClaim && Number(emailClaim.affectedRows || 0) > 0) {
            const blockMail = buildAccountBlockedEmail(
              currentCount,
              WEEKLY_CONTRIBUTOR_QUOTA,
              currentWeek.label,
              now
            );
            const sendRes = await sendFn(emailConfig, {
              to: email,
              subject: blockMail.subject,
              html: blockMail.html,
              text: blockMail.text,
            });
            if (sendRes.success) {
              blockingEmailsSent += 1;
            } else {
              await query(
                `UPDATE contributor_weekly_records
                 SET blocking_email_sent_at = NULL
                 WHERE user_id = ? AND week_key = ? AND blocking_email_sent_at = ?`,
                [userId, currentWeek.weekKey, now]
              );
              emailErrors.push({
                email,
                type: 'blocked_notification',
                error: sendRes.error || 'Failed to send blocking notification email',
              });
            }
          }
        }
      }
    }
  }

  return {
    success: true,
    ranAt: now.toISOString(),
    weekKey: currentWeek.weekKey,
    previousWeekKey: prevWeek.weekKey,
    checkedContributors,
    remindersSent,
    completionsSent,
    deadlineChecksMarked,
    accountsAutoBlocked,
    blockingEmailsSent,
    emailErrors,
  };
}
