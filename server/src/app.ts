import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { logger } from './logger.js';
import { AppError } from './errors.js';
import { loadViewer, rejectForeignOrigins } from './auth/middleware.js';
import { authRouter } from './auth/routes.js';
import { boardsRouter } from './boards/routes.js';
import { conversationsRouter } from './conversations/routes.js';
import { moderationRouter } from './moderation/routes.js';
import { accountsRouter } from './admin/accounts.js';
import { schoolAdminRouter } from './admin/schoolAdmin.js';
import { centralRouter } from './admin/central.js';
import { directoryRouter } from './directory.js';

const MAX_JSON_BODY = '32kb';

export function createApp() {
  const app = express();
  // Behind a reverse proxy, set TRUST_PROXY so rate limits see the client IP, not the proxy's.
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

  app.use(helmet());
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const requestId = (req.headers['x-request-id'] as string | undefined) ?? randomUUID();
        res.setHeader('x-request-id', requestId);
        return requestId;
      },
    }),
  );
  app.use(express.json({ limit: MAX_JSON_BODY }));
  app.use(cookieParser());
  app.use(rejectForeignOrigins);
  app.use(loadViewer);

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRouter);
  app.use('/api', directoryRouter);
  app.use('/api/boards', boardsRouter);
  app.use('/api/conversations', conversationsRouter);
  app.use('/api/moderation', moderationRouter);
  app.use('/api/accounts', accountsRouter);
  app.use('/api/school-admin', schoolAdminRouter);
  app.use('/api/central', centralRouter);

  app.use('/api', (_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'No such endpoint')));
  app.use(handleError);
  return app;
}

/** Known errors get their own message; anything else is logged and returned as a generic 500. */
function handleError(error: unknown, req: Request, res: Response, _next: NextFunction) {
  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (isBodyParserError(error)) {
    res.status(error.status).json({
      error: { code: 'BAD_REQUEST', message: 'Request body is not valid JSON or is too large' },
    });
    return;
  }
  req.log.error({ err: error }, 'unhandled error');
  res.status(500).json({
    error: {
      code: 'INTERNAL',
      message: 'Something went wrong. Please try again',
      requestId: req.id,
    },
  });
}

function isBodyParserError(error: unknown): error is { status: number } {
  const status = (error as { status?: unknown })?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
}
