import {
  Activity,
  CheckCircle2,
  Database,
  Layers,
  RefreshCw,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { LoadingState } from '../components/common/LoadingState';
import { StatusBadge } from '../components/common/StatusBadge';
import { useHealthCheck } from '../hooks/useHealthCheck';
import { formatUptime } from '../utils/format';

const ARCHITECTURE_PILLARS = [
  {
    title: 'React + TypeScript + Tailwind',
    description:
      'Modular Vite SPA structured with reusable UI components, protected role layouts, and Axios API services.',
    icon: Layers,
  },
  {
    title: 'Express + Zod + Prisma ORM',
    description:
      'Layered REST API separating routes, validation, controllers, business services, and PostgreSQL persistence.',
    icon: Database,
  },
  {
    title: 'Security & Inventory Integrity',
    description:
      'Prepared for HTTP-only JWT cookies, bcrypt hashing, RBAC guards, and atomic ticket inventory transactions.',
    icon: ShieldCheck,
  },
];

const PHASES = [
  { phase: 'Phase 1', title: 'Workspace, Architecture, Prisma Schema & Health API', active: true },
  { phase: 'Phase 2', title: 'Authentication, Registration & Role-Based Routes', active: false },
  { phase: 'Phase 3', title: 'Event Discovery, Search & Admin Event CRUD', active: false },
  { phase: 'Phase 4', title: 'Ticket Selection, Booking & Inventory Control', active: false },
  { phase: 'Phase 5', title: 'Payment Proof Uploads & Admin Verification', active: false },
  { phase: 'Phase 6', title: 'Transaction History & QR E-Ticket Generation', active: false },
  { phase: 'Phase 7', title: 'Admin Analytics, Security Hardening & Final QA', active: false },
];

export function HomePage() {
  const { health, loading, error, refresh } = useHealthCheck();

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      {/* Hero Banner */}
      <section className="rounded-2xl border border-brand-100 bg-white p-6 shadow-card sm:p-10">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-4">
            <StatusBadge label="Phase 1 Foundation Ready" tone="info" />
            <h1 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
              StagePass Event Ticketing Platform
            </h1>
            <p className="text-base leading-relaxed text-navy-600">
              Production-minded event discovery, booking reservation, payment verification, and
              QR-powered e-ticket delivery built with React, TypeScript, Express, Prisma, and
              PostgreSQL.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/events"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                <Ticket className="h-4 w-4" />
                Browse Events
              </Link>
              <a
                href="#status"
                className="inline-flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-100"
              >
                <Activity className="h-4 w-4" />
                Inspect Live API Health
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-surface-border bg-surface-page p-4 sm:min-w-[290px]">
            <div className="rounded-lg bg-white p-3.5 shadow-sm">
              <p className="text-xs font-medium text-navy-600">Core Models</p>
              <p className="mt-1 text-2xl font-bold text-navy-900">4</p>
              <p className="text-[11px] text-navy-600">User, Event, Tx, Ticket</p>
            </div>
            <div className="rounded-lg bg-white p-3.5 shadow-sm">
              <p className="text-xs font-medium text-navy-600">Client Port</p>
              <p className="mt-1 text-2xl font-bold text-brand-600">5173</p>
              <p className="text-[11px] text-navy-600">Vite + Proxy</p>
            </div>
            <div className="rounded-lg bg-white p-3.5 shadow-sm">
              <p className="text-xs font-medium text-navy-600">API Port</p>
              <p className="mt-1 text-2xl font-bold text-brand-600">5000</p>
              <p className="text-[11px] text-navy-600">Express REST</p>
            </div>
            <div className="rounded-lg bg-white p-3.5 shadow-sm">
              <p className="text-xs font-medium text-navy-600">Database</p>
              <p className="mt-1 text-2xl font-bold text-navy-900">5432</p>
              <p className="text-[11px] text-navy-600">PostgreSQL 16</p>
            </div>
          </div>
        </div>
      </section>

      {/* Live API & Database Health Section */}
      <section id="status" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold text-navy-900">Live System Health</h2>
            <p className="text-sm text-navy-600">
              Verified directly against <code className="rounded bg-white px-1.5 py-0.5 text-xs">GET /api/health</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
        </div>

        {loading && !health ? (
          <LoadingState label="Checking StagePass API and PostgreSQL connection..." />
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-white p-6 shadow-card">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <StatusBadge label="API Unreachable" tone="danger" />
                <p className="text-sm font-medium text-navy-900">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => void refresh()}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                Retry Connection
              </button>
            </div>
          </div>
        ) : health ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-surface-border bg-white p-5 shadow-card">
              <p className="text-xs font-medium uppercase tracking-wider text-navy-600">API Status</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-lg font-bold text-navy-900">{health.service}</span>
                <StatusBadge label={health.status.toUpperCase()} tone="success" />
              </div>
              <p className="mt-2 text-xs text-navy-600">Version {health.version}</p>
            </div>

            <div className="rounded-xl border border-surface-border bg-white p-5 shadow-card">
              <p className="text-xs font-medium uppercase tracking-wider text-navy-600">
                PostgreSQL
              </p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-lg font-bold capitalize text-navy-900">
                  {health.database}
                </span>
                <StatusBadge
                  label={health.database === 'connected' ? 'Connected' : 'Disconnected'}
                  tone={health.database === 'connected' ? 'success' : 'warning'}
                />
              </div>
              <p className="mt-2 text-xs text-navy-600">Prisma ORM probe</p>
            </div>

            <div className="rounded-xl border border-surface-border bg-white p-5 shadow-card">
              <p className="text-xs font-medium uppercase tracking-wider text-navy-600">
                Environment
              </p>
              <p className="mt-2 text-lg font-bold capitalize text-navy-900">
                {health.environment}
              </p>
              <p className="mt-2 text-xs text-navy-600">Cookie &amp; CORS configured</p>
            </div>

            <div className="rounded-xl border border-surface-border bg-white p-5 shadow-card">
              <p className="text-xs font-medium uppercase tracking-wider text-navy-600">Uptime</p>
              <p className="mt-2 text-lg font-bold text-navy-900">
                {formatUptime(health.uptimeSeconds)}
              </p>
              <p className="mt-2 truncate text-xs text-navy-600">
                Checked {new Date(health.timestamp).toLocaleTimeString()}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {/* Architecture Pillars */}
      <section id="architecture" className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Architecture Overview</h2>
          <p className="text-sm text-navy-600">
            Clean separation across UI components, API services, validation, and database models.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {ARCHITECTURE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="rounded-xl border border-surface-border bg-white p-6 shadow-card transition-shadow hover:shadow-card-hover"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-navy-900">{pillar.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-600">{pillar.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Phased Implementation Roadmap */}
      <section id="roadmap" className="rounded-2xl border border-surface-border bg-white p-6 shadow-card sm:p-8">
        <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold text-navy-900">Implementation Roadmap</h2>
            <p className="text-sm text-navy-600">
              Incremental delivery from foundation through verification and QR e-ticketing.
            </p>
          </div>
          <StatusBadge label="Phase 1 of 7" tone="info" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PHASES.map((item) => (
            <div
              key={item.phase}
              className={`flex items-start gap-3 rounded-xl border p-4 ${
                item.active
                  ? 'border-brand-200 bg-brand-50/70'
                  : 'border-surface-border bg-surface-page/60'
              }`}
            >
              <CheckCircle2
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  item.active ? 'text-brand-600' : 'text-slate-400'
                }`}
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                  {item.phase}
                </p>
                <p className="mt-0.5 text-sm font-medium text-navy-900">{item.title}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
