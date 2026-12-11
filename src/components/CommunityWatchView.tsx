import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Flag,
  LogIn,
  Search,
  ShieldAlert,
  ThumbsUp,
  XCircle,
} from 'lucide-react';
import type {
  CommunityScamReport,
  ScamReportCategory,
} from '../types/cyberkavach';
import type { RiskLevel } from '../utils/threatEngine';
import type { UiCopy } from '../data/translations';
import {
  confirmCommunityScamSighting,
  isAdminUser,
  moderateCommunityScamReport,
  submitCommunityScamReport,
} from '../services/cyberkavachService';

export interface CommunityReportPrefill {
  title: string;
  category: ScamReportCategory;
  indicator: string;
  description: string;
  riskLevel: RiskLevel;
}

interface CommunityWatchViewProps {
  user: User | null;
  copy: UiCopy;
  reports: CommunityScamReport[];
  isLoadingReports: boolean;
  prefill: CommunityReportPrefill | null;
  onClearPrefill: () => void;
  onReportSubmitted: (created: CommunityScamReport) => void;
  onReportUpdated: (reportId: string, patch: Partial<CommunityScamReport>) => void;
  onSignIn: () => void;
  isAuthenticating?: boolean;
}

const CATEGORIES: Array<'All' | ScamReportCategory> = [
  'All',
  'Phishing URL',
  'Scam SMS / Email',
  'QR / UPI Fraud',
  'Impersonation Call',
  'Fake Job / Investment',
];

const RISK_OPTIONS: RiskLevel[] = ['Critical', 'High', 'Medium', 'Low'];

function statusLabel(status: CommunityScamReport['status']): { text: string; color: string } {
  if (status === 'verified_threat') {
    return { text: 'Verified Threat', color: 'text-red-700 dark:text-red-300 font-semibold' };
  }
  if (status === 'dismissed') {
    return { text: 'Dismissed', color: 'text-slate-500 dark:text-[#8ea5bc] font-medium' };
  }
  return { text: 'Pending Verification', color: 'text-amber-700 dark:text-amber-300 font-semibold' };
}

export const CommunityWatchView: React.FC<CommunityWatchViewProps> = ({
  user,
  copy,
  reports,
  isLoadingReports,
  prefill,
  onClearPrefill,
  onReportSubmitted,
  onReportUpdated,
  onSignIn,
  isAuthenticating = false,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ScamReportCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(Boolean(prefill));

  const [title, setTitle] = useState(prefill?.title ?? '');
  const [category, setCategory] = useState<ScamReportCategory>(prefill?.category ?? 'Phishing URL');
  const [indicator, setIndicator] = useState(prefill?.indicator ?? '');
  const [description, setDescription] = useState(prefill?.description ?? '');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>(prefill?.riskLevel ?? 'High');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(new Set());

  const adminMode = isAdminUser(user);

  // Sync prefill if passed from a scanner report
  React.useEffect(() => {
    if (prefill) {
      setTitle(prefill.title);
      setCategory(prefill.category);
      setIndicator(prefill.indicator);
      setDescription(prefill.description);
      setRiskLevel(prefill.riskLevel);
      setShowForm(true);
      onClearPrefill();
    }
  }, [prefill, onClearPrefill]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (r.status === 'dismissed' && !adminMode) return false;
      if (selectedCategory !== 'All' && r.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.indicator.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [reports, selectedCategory, searchQuery, adminMode]);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (title.trim().length < 5) {
      setFormError('Title must be at least 5 characters.');
      return;
    }
    if (indicator.trim().length < 4) {
      setFormError('Enter the suspicious link, UPI handle, or message snippet (at least 4 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Describe what happened in at least 10 characters so others recognize the scam.');
      return;
    }

    if (!user || !user.emailVerified) {
      setFormError('Please sign in with a verified Google or Email account to submit a community scam report.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitCommunityScamReport(user, {
        title,
        category,
        indicator,
        description,
        riskLevel,
      });
      onReportSubmitted(created);
      setTitle('');
      setIndicator('');
      setDescription('');
      setFormSuccess('Thank you — your report has been submitted for community protection and verification.');
      setShowForm(false);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error
          ? 'Could not save report. Please ensure you are signed in with a verified Google or Email account.'
          : 'Could not save report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSighting = async (report: CommunityScamReport) => {
    setActionMessage(null);
    if (confirmedIds.has(report.id)) return;

    if (report.isSeeded) {
      setConfirmedIds((prev) => new Set(prev).add(report.id));
      onReportUpdated(report.id, { confirmCount: report.confirmCount + 1 });
      setActionMessage(`Sighting recorded for "${report.title}".`);
      return;
    }

    if (!user || !user.emailVerified) {
      setActionMessage('Sign in with a verified Google or Email account to confirm community scam sightings.');
      return;
    }

    try {
      await confirmCommunityScamSighting(user, report.id);
      setConfirmedIds((prev) => new Set(prev).add(report.id));
      onReportUpdated(report.id, { confirmCount: report.confirmCount + 1 });
      setActionMessage(`Sighting confirmed for "${report.title}".`);
    } catch (err: unknown) {
      setActionMessage(
        err instanceof Error && err.message.includes('already confirmed')
          ? err.message
          : 'Unable to confirm sighting right now.'
      );
    }
  };

  const handleModerate = async (
    report: CommunityScamReport,
    nextStatus: CommunityScamReport['status']
  ) => {
    if (!adminMode || report.isSeeded) return;
    try {
      await moderateCommunityScamReport(report.id, nextStatus, report.riskLevel);
      onReportUpdated(report.id, { status: nextStatus });
      setActionMessage(`Updated status for "${report.title}" to ${statusLabel(nextStatus).text}.`);
    } catch {
      setActionMessage('Moderation update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight">
            {copy.navCommunity}
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#b6c7d8]">
            Browse verified scam campaigns reported by the public and submit suspected fraud indicators for verification.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((prev) => !prev);
            setFormError(null);
            setFormSuccess(null);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Flag className="w-4 h-4" aria-hidden="true" />
          {showForm ? 'Close Report Form' : copy.reportScamCta}
        </button>
      </header>

      {formSuccess && (
        <div
          role="status"
          className="p-4 bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 rounded-xl flex items-center gap-2.5 text-sm text-emerald-900 dark:text-emerald-200"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-[#42dcbe] shrink-0" aria-hidden="true" />
          <span>{formSuccess}</span>
        </div>
      )}

      {/* Report Submission Form */}
      {showForm && (
        <section
          aria-label="Submit a suspected scam report"
          className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#1d324c]">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa]">
                Report a Suspected Scam
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#9cb2c9]">
                Personal numbers, OTPs, and email addresses are automatically redacted before saving.
              </p>
            </div>
            {(!user || !user.emailVerified) && (
              <button
                type="button"
                disabled={isAuthenticating}
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-[#42dcbe] bg-blue-50 dark:bg-[#18314f] hover:bg-blue-100 dark:hover:bg-[#1f3d62] disabled:opacity-55 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                {isAuthenticating ? 'Signing in…' : 'Sign in to publish'}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitReport} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="report-title" className="text-xs font-medium text-slate-800 dark:text-[#c7d7e8]">
                  Short Alert Title
                </label>
                <input
                  id="report-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Fake courier customs fee SMS link"
                  className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3.5 py-2 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="report-category" className="text-xs font-medium text-slate-800 dark:text-[#c7d7e8]">
                    Scam Category
                  </label>
                  <select
                    id="report-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ScamReportCategory)}
                    className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3 py-2 text-sm text-slate-900 dark:text-[#e6f0fa] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="report-risk" className="text-xs font-medium text-slate-800 dark:text-[#c7d7e8]">
                    Estimated Risk
                  </label>
                  <select
                    id="report-risk"
                    value={riskLevel}
                    onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                    className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3 py-2 text-sm text-slate-900 dark:text-[#e6f0fa] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none"
                  >
                    {RISK_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-indicator" className="text-xs font-medium text-slate-800 dark:text-[#c7d7e8]">
                Suspicious URL, UPI ID, or Message Snippet
              </label>
              <input
                id="report-indicator"
                type="text"
                maxLength={280}
                value={indicator}
                onChange={(e) => setIndicator(e.target.value)}
                placeholder="http://fake-bank-kyc.xyz or scammer.refund@okaxis"
                className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-description" className="text-xs font-medium text-slate-800 dark:text-[#c7d7e8]">
                How the Scam Operates
              </label>
              <textarea
                id="report-description"
                rows={3}
                maxLength={600}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what the sender asked you to do so others can avoid it."
                className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3.5 py-2 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                {submitting ? 'Submitting…' : 'Submit Report'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-lg transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Category Filter Controls */}
      <section className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-[#7f97b0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search community scam alerts"
              placeholder="Search domains, UPI handles, or keywords…"
              className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter reports by category"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#0c192b] rounded-lg"
          >
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-[#18314f] text-slate-900 dark:text-[#42dcbe] shadow-xs'
                      : 'text-slate-600 dark:text-[#9cb2c9] hover:text-slate-900 dark:hover:text-[#e6f0fa]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {actionMessage && (
          <p role="status" className="text-xs font-medium text-blue-800 dark:text-[#42dcbe] px-1">
            {actionMessage}
          </p>
        )}
      </section>

      {/* Community Feed List */}
      <section className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden">
        {isLoadingReports ? (
          <div className="p-6 space-y-4 animate-pulse">
            <div className="h-16 bg-slate-100 dark:bg-[#162942] rounded" />
            <div className="h-16 bg-slate-100 dark:bg-[#162942] rounded" />
            <div className="h-16 bg-slate-100 dark:bg-[#162942] rounded" />
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-[#e6f0fa]">
              No matching community alerts
            </p>
            <p className="text-xs text-slate-500 dark:text-[#9cb2c9]">
              Try a different keyword or category, or submit a new suspected scam above.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-[#243b57]" data-testid="community-reports-list">
            {filteredReports.map((item) => {
              const st = statusLabel(item.status);
              const alreadyConfirmed = confirmedIds.has(item.id);

              return (
                <li key={item.id} className="p-5 sm:p-6 hover:bg-slate-50/50 dark:hover:bg-[#162942]/50 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-[#9cb2c9]">
                        <span className={`inline-flex items-center gap-1 ${st.color}`}>
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {st.text}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700 dark:text-[#e6f0fa]">{item.riskLevel} Risk</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {item.confirmCount} sighting{item.confirmCount === 1 ? '' : 's'}
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa]">
                        {item.title}
                      </h3>

                      <div className="font-mono text-xs text-slate-800 dark:text-[#e6f0fa] bg-slate-50 dark:bg-[#0c192b] border border-slate-200 dark:border-[#243b57] rounded px-3 py-1.5 break-all">
                        {item.indicator}
                      </div>

                      <p className="text-sm text-slate-600 dark:text-[#b6c7d8] leading-relaxed">
                        {item.description}
                      </p>

                      <div className="text-xs text-slate-500 dark:text-[#8ea5bc]">
                        Reported by {item.reporterAlias} ·{' '}
                        <span className="font-mono tabular-nums">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap lg:flex-col items-stretch sm:items-end gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={alreadyConfirmed || item.status === 'dismissed'}
                        onClick={() => void handleConfirmSighting(item)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <ThumbsUp className="w-3.5 h-3.5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
                        {alreadyConfirmed ? 'Sighting Confirmed' : 'I Saw This Too'}
                      </button>

                      {adminMode && !item.isSeeded && (
                        <div className="flex items-center gap-2">
                          {item.status !== 'verified_threat' && (
                            <button
                              type="button"
                              onClick={() => void handleModerate(item, 'verified_threat')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-[#0c192b] bg-emerald-50 dark:bg-[#42dcbe] hover:bg-emerald-100 dark:hover:bg-[#36c7ab] rounded-md whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Verify
                            </button>
                          )}
                          {item.status !== 'dismissed' && (
                            <button
                              type="button"
                              onClick={() => void handleModerate(item, 'dismissed')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#c7d7e8] bg-slate-100 dark:bg-[#1d3452] hover:bg-slate-200 dark:hover:bg-[#244166] rounded-md whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              Dismiss
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
