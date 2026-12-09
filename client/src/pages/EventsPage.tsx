import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Filter, RotateCcw } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { EventCard } from '../components/events/EventCard';
import { SearchBar } from '../components/events/SearchBar';
import { fetchEvents } from '../services/event.service';
import type { ApiPaginationMeta } from '../types/api';
import type { EventItem } from '../types/models';
import { getApiErrorMessage } from '../utils/error';

const DEFAULT_CATEGORIES = ['Conference', 'Music', 'Technology', 'Arts & Theater', 'Sports', 'Comedy'];

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [meta, setMeta] = useState<ApiPaginationMeta>({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [sortBy, setSortBy] = useState<'eventDate' | 'price' | 'eventName'>('eventDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchEvents({
        search: search.trim() || undefined,
        category: category || undefined,
        city: city.trim() || undefined,
        dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
        sortBy,
        sortOrder,
        page,
        limit: 9,
      });
      setEvents(response.events);
      setMeta(response.meta);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load events right now.'));
    } finally {
      setLoading(false);
    }
  }, [search, category, city, dateFrom, sortBy, sortOrder, page]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleResetFilters = () => {
    setSearch('');
    setCategory('');
    setCity('');
    setDateFrom('');
    setSortBy('eventDate');
    setSortOrder('asc');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-brand-100 bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Explore Events</h1>
            <p className="mt-1 text-sm text-navy-600">
              Discover upcoming concerts, conferences, sports, and live experiences on StagePass.
            </p>
          </div>
          <p className="text-xs font-semibold text-navy-600">
            Showing {events.length} of {meta.total} published events
          </p>
        </div>

        {/* Search & Filters */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              <option value="">All Categories</option>
              {DEFAULT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <input
              type="text"
              aria-label="Filter by city"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(1);
              }}
              placeholder="City (e.g. Austin)"
              className="w-full rounded-lg border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <input
              type="date"
              aria-label="Filter from date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div className="flex gap-2">
            <select
              aria-label="Sort events"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [nextSort, nextOrder] = e.target.value.split(':') as [
                  'eventDate' | 'price' | 'eventName',
                  'asc' | 'desc',
                ];
                setSortBy(nextSort);
                setSortOrder(nextOrder);
                setPage(1);
              }}
              className="w-full rounded-lg border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              <option value="eventDate:asc">Date (Soonest)</option>
              <option value="eventDate:desc">Date (Latest)</option>
              <option value="price:asc">Price (Low to High)</option>
              <option value="price:desc">Price (High to Low)</option>
              <option value="eventName:asc">Name (A-Z)</option>
            </select>
          </div>
        </div>

        {search || category || city || dateFrom ? (
          <div className="mt-3 flex items-center justify-between border-t border-surface-border pt-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-600">
              <Filter className="h-3.5 w-3.5 text-brand-600" />
              Active filters applied
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </button>
          </div>
        ) : null}
      </div>

      {/* Results */}
      {loading ? (
        <LoadingState label="Loading published events..." />
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-between gap-4 rounded-xl border border-rose-200 bg-white p-6 shadow-card sm:flex-row"
        >
          <p className="text-sm font-medium text-rose-700">{error}</p>
          <button
            type="button"
            onClick={() => void loadEvents()}
            className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Try Again
          </button>
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="No events found"
          description="No published events matched your current search or filter criteria."
          action={
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Clear Filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>

          {meta.totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-white px-4 py-3 shadow-card">
              <p className="text-xs font-medium text-navy-600">
                Page {meta.page} of {meta.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
