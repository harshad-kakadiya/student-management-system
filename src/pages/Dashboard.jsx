import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Banknote, CalendarRange, Clock, IndianRupee, Layers, TrendingUp, Users, Wallet } from 'lucide-react';
import dashboardService from '../services/dashboardService.js';
import settingsService from '../services/settingsService.js';
import useFetch from '../hooks/useFetch.js';
import PageHeader, { Page } from '../components/common/PageHeader.jsx';
import StatCard, { StatCardSkeleton } from '../components/dashboard/StatCard.jsx';
import StandardCard from '../components/dashboard/StandardCard.jsx';
import YearStudentsChart from '../components/dashboard/YearStudentsChart.jsx';
import StdGrowthChart, { buildStdGrowthRows } from '../components/dashboard/StdGrowthChart.jsx';
import FeeCollectionChart from '../components/dashboard/FeeCollectionChart.jsx';
import StdCountChart from '../components/dashboard/StdCountChart.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import { useStandards } from '../context/StandardsContext.jsx';
import { formatCurrency } from '../utils/helpers.js';

function ChartCard({ title, subtitle, children, legend, className = '' }) {
  return (
    <div className={`card-lux flex h-full flex-col p-6 ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
        </div>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
      {legend && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line/80 pt-4 text-xs text-ink-muted">
          {legend}
        </div>
      )}
    </div>
  );
}

function LegendDot({ color, label }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-2 w-2 rounded-[3px]" style={{ backgroundColor: color }} aria-hidden />
      {label}
    </span>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { compareStandards } = useStandards();
  const stats = useFetch(() => dashboardService.getStats(), []);
  const standards = useFetch(() => dashboardService.getStandards(), []);
  const years = useFetch(() => dashboardService.getYears(), []);
  const yearStandards = useFetch(() => dashboardService.getYearStandards(), []);
  const feeMaster = useFetch(() => settingsService.getFeeMaster(), []);
  const growth = useMemo(
    () => buildStdGrowthRows(yearStandards.data || [], compareStandards),
    [yearStandards.data, compareStandards],
  );
  const s = stats.data;
  const fm = feeMaster.data;
  const feeRowsSet = (fm?.fees || []).filter((r) => r.sem1 != null || r.sem2 != null).length;

  return (
    <Page>
      <PageHeader title="Overview" subtitle="Admissions, fees and year-wise growth at a glance." />

      {/* Summary */}
      <section aria-label="Summary">
        {stats.error ? (
          <div className="card-lux p-5">
            <ErrorState message={stats.error} onRetry={stats.reload} />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.loading || !s ? (
              Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
            ) : (
              <>
                <StatCard label="Total Students" value={s.totalStudents.toLocaleString('en-IN')} icon={Users} tone="navy" delay={0} />
                <StatCard label="Total Expected Fees" value={formatCurrency(s.totalExpectedFees)} icon={Wallet} tone="gold" delay={60} />
                <StatCard label="Total Collected Fees" value={formatCurrency(s.totalCollectedFees)} icon={Banknote} tone="green" delay={120} />
                <StatCard label="Total Pending Fees" value={formatCurrency(s.totalPendingFees)} icon={Clock} tone="rose" delay={180} />
              </>
            )}
          </div>
        )}
      </section>

      {/* Fee Master shortcut */}
      <section className="mt-6" aria-label="Fee Master">
        <button
          type="button"
          onClick={() => navigate('/settings?tab=fees')}
          className="card-lux group relative flex w-full flex-col gap-4 overflow-hidden p-5 text-left transition duration-300 hover:-translate-y-0.5 hover:border-gold-line hover:shadow-pop focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-gold/[0.1] via-gold/[0.03] to-transparent"
            aria-hidden
          />
          <div className="relative flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-navy text-gold shadow-soft ring-1 ring-navy/20">
              <IndianRupee className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="section-label">Fee Master</p>
              <p className="mt-1.5 font-display text-xl font-semibold tracking-tight text-ink">
                {feeMaster.loading
                  ? 'Loading…'
                  : fm?.academicYear
                    ? `Academic year ${fm.academicYear}`
                    : 'Set academic year & fees'}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {feeMaster.loading
                  ? '—'
                  : feeRowsSet
                    ? `${feeRowsSet} standard${feeRowsSet === 1 ? '' : 's'} have fees set · open to edit`
                    : 'Open Fee Master to set Sem 1 / Sem 2 fees'}
              </p>
            </div>
          </div>
          <span className="relative inline-flex items-center gap-2 self-start rounded-xl border border-navy/10 bg-white/70 px-3.5 py-2 text-sm font-semibold text-navy transition group-hover:border-gold-line group-hover:bg-gold-soft sm:self-center">
            Open Fee Master <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </span>
        </button>
      </section>

      {/* Year + growth charts — half width each */}
      <section className="mt-8 grid gap-5 lg:grid-cols-2" aria-label="Year charts">
        <ChartCard
          title="Students by year"
          subtitle="Enrolled students in each academic year"
          legend={
            <>
              <LegendDot color="#C4A35A" label="Earlier / last year" />
              <LegendDot color="#0B1F3A" label="This year" />
            </>
          }
        >
          {years.loading ? (
            <LoadingState label="Loading…" />
          ) : years.error ? (
            <ErrorState message={years.error} onRetry={years.reload} />
          ) : !years.data?.length ? (
            <EmptyState icon={CalendarRange} title="No year data yet" description="Appears once students have an academic year." />
          ) : (
            <YearStudentsChart years={years.data} />
          )}
        </ChartCard>

        <ChartCard
          title="Growth by standard"
          subtitle={
            growth.lastYear && growth.thisYear
              ? `${growth.lastYear} vs ${growth.thisYear}`
              : 'Last year vs this year per standard'
          }
          legend={
            <>
              {growth.lastYear && <LegendDot color="#C4A35A" label="Last year" />}
              <LegendDot color="#0B1F3A" label="This year" />
              <span className="text-success">+N = more this year</span>
            </>
          }
        >
          {yearStandards.loading ? (
            <LoadingState label="Loading…" />
          ) : yearStandards.error ? (
            <ErrorState message={yearStandards.error} onRetry={yearStandards.reload} />
          ) : !growth.rows.length ? (
            <EmptyState icon={TrendingUp} title="No comparison yet" description="Needs students across academic years." />
          ) : (
            <StdGrowthChart rows={growth.rows} lastYear={growth.lastYear} thisYear={growth.thisYear} />
          )}
        </ChartCard>
      </section>

      {/* Fee + current std charts */}
      <section className="mt-5 grid gap-5 lg:grid-cols-2" aria-label="Fee and standard charts">
        <ChartCard title="Fee collection" subtitle="Expected, collected and pending">
          {stats.loading || !s ? (
            <LoadingState label="Loading…" />
          ) : stats.error ? (
            <ErrorState message={stats.error} onRetry={stats.reload} />
          ) : (
            <FeeCollectionChart expected={s.totalExpectedFees} collected={s.totalCollectedFees} pending={s.totalPendingFees} />
          )}
        </ChartCard>

        <ChartCard title="Students by standard" subtitle="Active students right now">
          {standards.loading ? (
            <LoadingState label="Loading…" />
          ) : standards.error ? (
            <ErrorState message={standards.error} onRetry={standards.reload} />
          ) : !standards.data?.length ? (
            <EmptyState icon={Layers} title="No standards yet" description="Appears once students are admitted." />
          ) : (
            <StdCountChart standards={standards.data} />
          )}
        </ChartCard>
      </section>

      {/* Standard cards */}
      <section className="mt-10" aria-label="Standards">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="mb-2 h-px w-10 bg-gradient-to-r from-gold to-transparent" aria-hidden />
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Standard-wise</h2>
            <p className="mt-1 text-sm text-ink-muted">Open a standard to view its students.</p>
          </div>
          <Link
            to="/students"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy transition hover:text-gold-dark"
          >
            All students <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {standards.loading ? (
          <div className="card-lux p-5">
            <LoadingState label="Loading standards…" />
          </div>
        ) : standards.error ? (
          <div className="card-lux p-5">
            <ErrorState message={standards.error} onRetry={standards.reload} />
          </div>
        ) : !standards.data?.length ? (
          <div className="card-lux p-5">
            <EmptyState icon={Layers} title="No standards yet" description="Standards appear here once students are admitted." />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {standards.data.map((item) => (
              <StandardCard
                key={item.standard}
                item={item}
                onClick={() => navigate(`/students?standard=${encodeURIComponent(item.standard)}`)}
              />
            ))}
          </div>
        )}
      </section>
    </Page>
  );
}
