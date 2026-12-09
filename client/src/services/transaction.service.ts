import { api } from './api';
import type { ApiPaginationMeta, ApiSuccessResponse } from '../types/api';
import type { PaymentProof, Transaction, TransactionStatus } from '../types/models';

export interface CreateBookingPayload {
  eventId: string;
  quantity: number;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone?: string | null;
}

export interface ListTransactionsParams {
  search?: string;
  status?: TransactionStatus | '';
  eventId?: string;
  userId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface ListTransactionsResponse {
  transactions: Transaction[];
  meta: ApiPaginationMeta;
}

export async function createBooking(
  payload: CreateBookingPayload,
  idempotencyKey?: string,
): Promise<Transaction> {
  const response = await api.post<ApiSuccessResponse<{ transaction: Transaction }>>(
    '/transactions',
    payload,
    idempotencyKey
      ? {
          headers: {
            'Idempotency-Key': idempotencyKey,
          },
        }
      : undefined,
  );
  return response.data.data.transaction;
}

export async function fetchMyTransactions(
  params: ListTransactionsParams = {},
): Promise<ListTransactionsResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );
  const response = await api.get<ApiSuccessResponse<{ transactions: Transaction[] }>>(
    '/transactions',
    { params: cleanParams },
  );
  return {
    transactions: response.data.data.transactions,
    meta: response.data.meta ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      total: response.data.data.transactions.length,
      totalPages: 1,
    },
  };
}

export async function fetchMyTransactionById(id: string): Promise<Transaction> {
  const response = await api.get<ApiSuccessResponse<{ transaction: Transaction }>>(
    `/transactions/${id}`,
  );
  return response.data.data.transaction;
}

export async function cancelBooking(id: string): Promise<Transaction> {
  const response = await api.patch<ApiSuccessResponse<{ transaction: Transaction }>>(
    `/transactions/${id}/cancel`,
  );
  return response.data.data.transaction;
}

export async function fetchAdminTransactions(
  params: ListTransactionsParams = {},
): Promise<ListTransactionsResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );
  const response = await api.get<ApiSuccessResponse<{ transactions: Transaction[] }>>(
    '/admin/transactions',
    { params: cleanParams },
  );
  return {
    transactions: response.data.data.transactions,
    meta: response.data.meta ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      total: response.data.data.transactions.length,
      totalPages: 1,
    },
  };
}

export async function fetchAdminTransactionById(id: string): Promise<Transaction> {
  const response = await api.get<ApiSuccessResponse<{ transaction: Transaction }>>(
    `/admin/transactions/${id}`,
  );
  return response.data.data.transaction;
}

export async function submitPaymentProof(id: string, file: File, onUploadProgress?: (percent: number) => void): Promise<PaymentProof> {
  const form = new FormData();
  form.append('receipt', file);
  const response = await api.post<ApiSuccessResponse<{ paymentProof: PaymentProof }>>(
    `/transactions/${id}/payment-proof`, form, {
      headers: { 'Content-Type': undefined },
      onUploadProgress: (event) => onUploadProgress?.(event.total ? Math.round((event.loaded * 100) / event.total) : 0),
    },
  );
  return response.data.data.paymentProof;
}

export async function getPaymentInstructions(): Promise<{ bankName: string; accountHolder: string; accountNumber: string; instructions: string; demonstration: boolean }> {
  const response = await api.get<ApiSuccessResponse<{ paymentInstructions: { bankName: string; accountHolder: string; accountNumber: string; instructions: string; demonstration: boolean } }>>('/transactions/payment-instructions');
  return response.data.data.paymentInstructions;
}

export async function fetchPaymentProofUrl(proofId: string): Promise<string> {
  const response = await api.get<Blob>(`/transactions/payment-proofs/${proofId}`, { responseType: 'blob' });
  return URL.createObjectURL(response.data);
}

export async function reviewPayment(id: string, action: 'verify' | 'reject', reason?: string): Promise<Transaction> {
  const response = await api.patch<ApiSuccessResponse<{ transaction: Transaction }>>(
    `/admin/payments/${id}/${action}`, action === 'reject' ? { reason } : {},
  );
  return response.data.data.transaction;
}

export async function fetchPayments(params: ListTransactionsParams = {}): Promise<ListTransactionsResponse> {
  const response = await api.get<ApiSuccessResponse<{ transactions: Transaction[] }>>('/admin/payments', { params });
  return { transactions: response.data.data.transactions, meta: response.data.meta ?? { page: 1, limit: 10, total: 0, totalPages: 1 } };
}
