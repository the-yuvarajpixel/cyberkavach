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
    return { text: 'Verified Threat', color: 'text-red-700 font-semibold' };
  }
  if (status === 'dismissed') {
    return { text: 'Dismissed', color: 'text-slate-500 font-medium' };
  }
  return { text: 'Pending Verification', color: 'text-amber-700 font-semibold' };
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

    if (!user) {
      setFormError('Please sign in with Google to submit a verified community scam report.');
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
          ? 'Could not save report. Please ensure you are signed in with a verified Google account.'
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

    if (!user) {
      setActionMessage('Sign in with Google to confirm community scam sightings.');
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
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{copy.navCommunity}</h1>
          <p className="text-sm text-slate-600">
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
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Flag className="w-4 h-4" aria-hidden="true" />
          {showForm ? 'Close Report Form' : copy.reportScamCta}
        </button>
      </header>

      {formSuccess && (
        <div
          role="status"
          className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>{formSuccess}</span>
        </div>
      )}

      {/* Report Submission Form */}
      {showForm && (
        <section
          aria-label="Submit a suspected scam report"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Report a Suspected Scam</h2>
              <p className="text-xs text-slate-500">
                Personal numbers, OTPs, and email addresses are automatically redacted before saving.
              </p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                {copy.signInBtn} to publish
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitReport} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="report-title" className="text-xs font-medium text-slate-800">
                  Short Alert Title
                </label>
                <input
                  id="report-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Fake courier customs fee SMS link"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="report-category" className="text-xs font-medium text-slate-800">
                    Scam Category
                  </label>
                  <select
                    id="report-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ScamReportCategory)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="report-risk" className="text-xs font-medium text-slate-800">
                    Estimated Risk
                  </label>
                  <select
                    id="report-risk"
                    value={riskLevel}
                    onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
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
              <label htmlFor="report-indicator" className="text-xs font-medium text-slate-800">
                Suspicious URL, UPI ID, or Message Snippet
              </label>
              <input
                id="report-indicator"
                type="text"
                maxLength={280}
                value={indicator}
                onChange={(e) => setIndicator(e.target.value)}
                placeholder="http://fake-bank-kyc.xyz or scammer.refund@okaxis"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-description" className="text-xs font-medium text-slate-800">
                How the Scam Operates
              </label>
              <textarea
                id="report-description"
                rows={3}
                maxLength={600}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what the sender asked you to do so others can avoid it."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                {submitting ? 'Submitting…' : 'Submit Report'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Category Filter Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search community scam alerts"
              placeholder="Search domains, UPI handles, or keywords…"
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter reports by category"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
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
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {actionMessage && (
          <p role="status" className="text-xs font-medium text-blue-800 px-1">
            {actionMessage}
          </p>
        )}
      </section>

      {/* Community Feed List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoadingReports ? (
          <div className="p-6 space-y-4 animate-pulse">
            <div className="h-16 bg-slate-100 rounded" />
            <div className="h-16 bg-slate-100 rounded" />
            <div className="h-16 bg-slate-100 rounded" />
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">No matching community alerts</p>
            <p className="text-xs text-slate-500">
              Try a different keyword or category, or submit a new suspected scam above.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200" data-testid="community-reports-list">
            {filteredReports.map((item) => {
              const st = statusLabel(item.status);
              const alreadyConfirmed = confirmedIds.has(item.id);

              return (
                <li key={item.id} className="p-5 sm:p-6 hover:bg-slate-50/50 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className={`inline-flex items-center gap-1 ${st.color}`}>
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {st.text}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700">{item.riskLevel} Risk</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {item.confirmCount} sighting{item.confirmCount === 1 ? '' : 's'}
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>

                      <div className="font-mono text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded px-3 py-1.5 break-all">
                        {item.indicator}
                      </div>

                      <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>

                      <div className="text-xs text-slate-500">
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
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <ThumbsUp className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                        {alreadyConfirmed ? 'Sighting Confirmed' : 'I Saw This Too'}
                      </button>

                      {adminMode && !item.isSeeded && (
                        <div className="flex items-center gap-2">
                          {item.status !== 'verified_threat' && (
                            <button
                              type="button"
                              onClick={() => void handleModerate(item, 'verified_threat')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Verify
                            </button>
                          )}
                          {item.status !== 'dismissed' && (
                            <button
                              type="button"
                              onClick={() => void handleModerate(item, 'dismissed')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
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
