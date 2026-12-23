import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import * as crypto from 'crypto';
import { RequestWithContext } from '../interfaces/request-with-context.interface';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RequestContextMiddleware.name);

  use(req: RequestWithContext, res: any, next: (error?: any) => void): void {
    const requestId =
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    req.requestId = requestId;
    req.startTime = Date.now();
    if (res && typeof res.setHeader === 'function') {
      res.setHeader('X-Request-Id', requestId);
    }

    const method = req.method || 'GET';
    const path = req.originalUrl || req.url || '';
    const traceEnabled =
      typeof process !== 'undefined' && process.env?.LIFECYCLE_TRACE === 'true';

    if (traceEnabled) {
      this.logger.log(
        `[${requestId}] 1. Middleware (RequestContextMiddleware) enter ${method} ${path}`,
      );
    }

    if (res && typeof res.on === 'function') {
      res.on('finish', () => {
        const durationMs = Date.now() - (req.startTime || Date.now());
        this.logger.log(
          `[${requestId}] ${method} ${path} -> ${res.statusCode} (${durationMs}ms)`,
        );
      });
    }

    next();
  }
}
