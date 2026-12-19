import { pino } from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  // Never let credentials reach the logs, even if a request body is logged by mistake.
  redact: [
    'req.headers.cookie',
    'req.body.password',
    'req.body.passkey',
    'res.headers["set-cookie"]',
  ],
});
