import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { RequestWithContext } from '../interfaces/request-with-context.interface';

@Injectable()
export class LifecycleTraceInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LifecycleTraceInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const traceEnabled = typeof process !== 'undefined' && process.env?.LIFECYCLE_TRACE === 'true';

    if (traceEnabled) {
      this.logger.log(
        `[${request?.requestId ?? 'no-id'}] 3. Interceptor (LifecycleTraceInterceptor) BEFORE handler`,
      );
    }

    return next.handle().pipe(
      tap({
        next: () => {
          if (traceEnabled) {
            this.logger.log(
              `[${request?.requestId ?? 'no-id'}] 5. Interceptor (LifecycleTraceInterceptor) AFTER handler (success)`,
            );
          }
        },
        error: (err: any) => {
          if (traceEnabled) {
            this.logger.warn(
              `[${request?.requestId ?? 'no-id'}] 5. Interceptor (LifecycleTraceInterceptor) ERROR path (${err?.name || err})`,
            );
          }
        },
      }),
    );
  }
}
