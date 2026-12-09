import { api } from './api';
import type { ApiSuccessResponse, HealthStatusData } from '../types/api';

export async function fetchHealthStatus(): Promise<HealthStatusData> {
  const response = await api.get<ApiSuccessResponse<HealthStatusData>>('/health');
  return response.data.data;
}
