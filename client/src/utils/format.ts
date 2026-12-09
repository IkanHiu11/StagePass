export function formatCurrency(value: number | string, currency = 'USD'): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(numeric)) {
    return '$0.00';
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(numeric);
}

export function formatUptime(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const remSeconds = seconds % 60;
  if (minutes < 60) {
    return `${minutes}m ${remSeconds}s`;
  }
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return `${hours}h ${remMinutes}m`;
}

export function formatEventDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function formatEventDateTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

export function getAvailabilityBadge(availableTickets: number, capacity: number) {
  if (availableTickets <= 0) {
    return { label: 'Sold Out', tone: 'danger' as const };
  }
  if (capacity > 0 && availableTickets <= Math.max(5, Math.floor(capacity * 0.1))) {
    return { label: `Only ${availableTickets} left`, tone: 'warning' as const };
  }
  return { label: `${availableTickets} available`, tone: 'success' as const };
}

export function getTransactionStatusBadge(status: string) {
  switch (status) {
    case 'PENDING_PAYMENT':
      return { label: 'Pending Payment', tone: 'warning' as const };
    case 'WAITING_VERIFICATION':
      return { label: 'Waiting Verification', tone: 'info' as const };
    case 'VERIFIED':
      return { label: 'Verified', tone: 'success' as const };
    case 'REJECTED':
      return { label: 'Rejected', tone: 'danger' as const };
    case 'CANCELLED':
      return { label: 'Cancelled', tone: 'neutral' as const };
    default:
      return { label: status, tone: 'neutral' as const };
  }
}

export function getTicketStatusBadge(status: string) {
  switch (status) {
    case 'VALID':
      return { label: 'Valid', tone: 'success' as const };
    case 'USED':
      return { label: 'Checked In', tone: 'neutral' as const };
    case 'CANCELLED':
      return { label: 'Cancelled', tone: 'danger' as const };
    default:
      return { label: status, tone: 'neutral' as const };
  }
}
