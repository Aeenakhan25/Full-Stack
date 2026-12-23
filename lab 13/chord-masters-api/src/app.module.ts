import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { CartModule } from './cart/cart.module';
import { CommonModule } from './common/common.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LifecycleTraceInterceptor } from './common/interceptors/lifecycle-trace.interceptor';
import { ResponseWrapperInterceptor } from './common/interceptors/response-wrapper.interceptor';
import { RequestContextMiddleware } from './common/middleware/request-context.middleware';
import { TracedValidationPipe } from './common/pipes/traced-validation.pipe';
import { OrdersModule } from './orders/orders.module';
import { ProductsModule } from './products/products.module';
import { ReviewsModule } from './reviews/reviews.module';
import { UsersModule } from './users/users.module';
import { buildDataSourceOptions } from './database/data-source';

@Module({
  imports: [
    TypeOrmModule.forRoot(buildDataSourceOptions()),
    CommonModule,
    UsersModule,
    AuthModule,
    ProductsModule,
    CartModule,
    OrdersModule,
    ReviewsModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_PIPE,
      useClass: TracedValidationPipe,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LifecycleTraceInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseWrapperInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
