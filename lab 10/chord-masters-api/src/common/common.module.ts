import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JWT_SECRET } from './constants';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { LifecycleTraceInterceptor } from './interceptors/lifecycle-trace.interceptor';
import { ResponseWrapperInterceptor } from './interceptors/response-wrapper.interceptor';
import { RequestContextMiddleware } from './middleware/request-context.middleware';
import { PositiveIntPipe } from './pipes/positive-int.pipe';
import { TracedValidationPipe } from './pipes/traced-validation.pipe';
import { HttpExceptionFilter } from './filters/http-exception.filter';

@Global()
@Module({
  imports: [
    JwtModule.register({
      secret: JWT_SECRET,
      signOptions: { expiresIn: 60 * 60 * 24 * 7 },
    }),
  ],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    ResponseWrapperInterceptor,
    LifecycleTraceInterceptor,
    PositiveIntPipe,
    TracedValidationPipe,
    HttpExceptionFilter,
    RequestContextMiddleware,
  ],
  exports: [
    JwtModule,
    JwtAuthGuard,
    RolesGuard,
    ResponseWrapperInterceptor,
    LifecycleTraceInterceptor,
    PositiveIntPipe,
    TracedValidationPipe,
    HttpExceptionFilter,
    RequestContextMiddleware,
  ],
})
export class CommonModule {}
