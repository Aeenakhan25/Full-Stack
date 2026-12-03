import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { RequestWithContext } from '../interfaces/request-with-context.interface';
import { WrappedResponse } from '../interfaces/wrapped-response.interface';

function isAlreadyWrapped(value: unknown): value is WrappedResponse<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'success' in value &&
    (value as Record<string, unknown>).success === true &&
    'data' in value
  );
}

@Injectable()
export class ResponseWrapperInterceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<any> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const requestId = request?.requestId ?? 'unknown';

    return next.handle().pipe(
      map((data: unknown) => {
        if (isAlreadyWrapped(data)) {
          return data;
        }
        return {
          success: true as const,
          data,
          requestId,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
