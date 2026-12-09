import { api } from './api';
import type { ApiPaginationMeta, ApiSuccessResponse } from '../types/api';
import type { EventItem, EventStatus } from '../types/models';

export interface ListEventsParams {
  search?: string;
  category?: string;
  city?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: EventStatus;
  sortBy?: 'eventDate' | 'price' | 'createdAt' | 'eventName';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface ListEventsResponse {
  events: EventItem[];
  meta: ApiPaginationMeta;
}

export interface EventMutationPayload {
  eventName: string;
  description: string;
  eventDate: string;
  endDate?: string | null;
  venue: string;
  city: string;
  category: string;
  price: number;
  capacity: number;
  imageUrl?: string | null;
  status?: 'DRAFT' | 'PUBLISHED';
}

export async function fetchEvents(params: ListEventsParams = {}): Promise<ListEventsResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );

  const response = await api.get<ApiSuccessResponse<{ events: EventItem[] }>>('/events', {
    params: cleanParams,
  });

  return {
    events: response.data.data.events,
    meta: response.data.meta ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 12,
      total: response.data.data.events.length,
      totalPages: 1,
    },
  };
}

export async function fetchEventById(id: string): Promise<EventItem> {
  const response = await api.get<ApiSuccessResponse<{ event: EventItem }>>(`/events/${id}`);
  return response.data.data.event;
}

export async function createEvent(payload: EventMutationPayload): Promise<EventItem> {
  const response = await api.post<ApiSuccessResponse<{ event: EventItem }>>('/events', payload);
  return response.data.data.event;
}

export async function updateEvent(
  id: string,
  payload: Partial<EventMutationPayload> & { status?: EventStatus },
): Promise<EventItem> {
  const response = await api.put<ApiSuccessResponse<{ event: EventItem }>>(
    `/events/${id}`,
    payload,
  );
  return response.data.data.event;
}

export async function updateEventStatus(id: string, status: EventStatus): Promise<EventItem> {
  const response = await api.patch<ApiSuccessResponse<{ event: EventItem }>>(
    `/events/${id}/status`,
    { status },
  );
  return response.data.data.event;
}

export async function deleteEvent(id: string): Promise<void> {
  await api.delete<ApiSuccessResponse<{ deleted: boolean; id: string }>>(`/events/${id}`);
}
