import { useCallback, useEffect, useState } from 'react';
import { fetchHealthStatus } from '../services/health.service';
import type { HealthStatusData } from '../types/api';

interface UseHealthCheckResult {
  health: HealthStatusData | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useHealthCheck(): UseHealthCheckResult {
  const [health, setHealth] = useState<HealthStatusData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch {
      setHealth(null);
      setError('Backend API is currently unreachable. Start the Express server on port 5000.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { health, loading, error, refresh };
}
