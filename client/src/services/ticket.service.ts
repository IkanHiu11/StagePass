import { api } from './api';
import type { ApiPaginationMeta, ApiSuccessResponse } from '../types/api';
import type { Ticket, TicketStatus } from '../types/models';

export interface ListTicketsParams {
  status?: TicketStatus | '';
  eventId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface ListTicketsResponse {
  tickets: Ticket[];
  meta: ApiPaginationMeta;
}

export async function fetchMyTickets(params: ListTicketsParams = {}): Promise<ListTicketsResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );

  const response = await api.get<ApiSuccessResponse<{ tickets: Ticket[] }>>('/tickets', {
    params: cleanParams,
  });

  return {
    tickets: response.data.data.tickets,
    meta: response.data.meta ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 12,
      total: response.data.data.tickets.length,
      totalPages: 1,
    },
  };
}

export async function fetchMyTicketById(id: string): Promise<Ticket> {
  const response = await api.get<ApiSuccessResponse<{ ticket: Ticket }>>(`/tickets/${id}`);
  return response.data.data.ticket;
}

export async function fetchMyTicketQr(
  id: string,
): Promise<{ ticketId: string; ticketCode: string; qrCode: string }> {
  const response = await api.get<
    ApiSuccessResponse<{ ticketId: string; ticketCode: string; qrCode: string }>
  >(`/tickets/${id}/qr`);
  return response.data.data;
}

export function getTicketDownloadUrl(id: string): string {
  const baseURL =
    import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '/api';
  return `${baseURL}/tickets/${id}/download`;
}

export async function verifyTicketCheckIn(token: string): Promise<Ticket> {
  const response = await api.post<ApiSuccessResponse<{ ticket: Ticket }>>(
    '/admin/tickets/verify',
    { token },
  );
  return response.data.data.ticket;
}

export async function fetchAdminTickets(
  params: ListTicketsParams = {},
): Promise<ListTicketsResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );

  const response = await api.get<ApiSuccessResponse<{ tickets: Ticket[] }>>('/admin/tickets', {
    params: cleanParams,
  });

  return {
    tickets: response.data.data.tickets,
    meta: response.data.meta ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 12,
      total: response.data.data.tickets.length,
      totalPages: 1,
    },
  };
}
