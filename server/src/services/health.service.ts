import { env } from '../config/env';
import { checkDatabaseConnection, DatabaseStatus } from '../config/prisma';

export interface HealthStatus {
  status: 'ok';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  database: DatabaseStatus;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const database = await checkDatabaseConnection();

  return {
    status: 'ok',
    service: 'stagepass-api',
    version: '1.0.0',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
  };
}
