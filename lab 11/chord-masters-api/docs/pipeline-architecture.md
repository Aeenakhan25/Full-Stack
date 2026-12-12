# NestJS Request Lifecycle Pipeline Architecture

This document details the complete NestJS request-response processing pipeline implemented in the **Chord Masters E-Commerce Application** (`lab 9/chord-masters-api`).

---

## 1. Complete Pipeline Flow Diagram

```text
Incoming HTTP Request
        │
        ▼
[ 1. Middleware ] ──────────────► RequestContextMiddleware
        │                         • Generates unique UUID (`X-Request-Id`)
        │                         • Attaches requestId & startTime to request
        │                         • Logs response status & total duration on finish
        ▼
[ 2. Guards ] ──────────────────► JwtAuthGuard & RolesGuard
        │                         • JwtAuthGuard: verifies Bearer token & attaches user
        │                         • RolesGuard: enforces `@Roles('admin')` metadata
        │                         • Fails fast: returns 401 / 403 before pipes or handlers run
        ▼
[ 3. Interceptors (Pre) ] ──────► LifecycleTraceInterceptor
        │                         • Records entry point and logs timestamp before handler
        ▼
[ 4. Pipes ] ───────────────────► PositiveIntPipe & TracedValidationPipe
        │                         • PositiveIntPipe: transforms & validates route IDs (>= 1)
        │                         • TracedValidationPipe: transforms & validates incoming DTOs/payloads
        │                         • Rejects invalid types immediately with 400 Bad Request
        ▼
[ 5. Controller & Service ] ────► Cart, Products, Orders, Reviews, Auth
        │                         • Injects authenticated user via `@CurrentUser()` decorator
        │                         • Executes TypeORM / business logic operations
        ▼
[ 6. Interceptors (Post) ] ─────► ResponseWrapperInterceptor
        │                         • Wraps all responses in standard contract:
        │                           { "success": true, "data": ..., "requestId": "...", "timestamp": "..." }
        ▼
Outgoing HTTP Response

─────────────────────────────────────────────────────────────────────────────
[ Exception Filter ] ───────────► HttpExceptionFilter (Global)
  (Intercepts any error thrown at any stage of the pipeline)
  • Catches HttpException and standard Errors
  • Returns unified contract:
    { "success": false, "statusCode": 404, "error": "...", "message": "...", "requestId": "..." }
```

---

## 2. Pipeline Components Reference

### Stage 1: Middleware (`src/common/middleware/request-context.middleware.ts`)
- **Role:** Every incoming request passes through `RequestContextMiddleware` first.
- **Actions:**
  - Generates a cryptographically random UUID (`crypto.randomUUID()`).
  - Sets `req.requestId` and adds the `X-Request-Id` response header for distributed tracing.
  - Registers a `res.on('finish')` listener that logs the HTTP method, URL path, response status code, and latency in milliseconds.

### Stage 2: Guards (`src/common/guards/`)
- **Role:** Guards decide whether a given request will be handled by the route handler or rejected early.
- **Components:**
  - `JwtAuthGuard` (`jwt-auth.guard.ts`): Bypasses routes marked `@Public()`. For protected routes, extracts the `Bearer <token>`, verifies signature and expiration with `JwtService`, and attaches the decoded user payload to `req.user`. Throws `401 Unauthorized` if invalid or missing.
  - `RolesGuard` (`roles.guard.ts`): Reads role metadata attached via `@Roles(...)` using NestJS `Reflector`. Verifies that `req.user.role` matches the required role (e.g. `'admin'`). Throws `403 Forbidden` if unauthorized.

### Stage 3: Interceptors — Pre-Handler (`src/common/interceptors/`)
- **Role:** Interceptors bind extra logic before and after method execution.
- **Components:**
  - `LifecycleTraceInterceptor` (`lifecycle-trace.interceptor.ts`): Logs entering the handler when lifecycle tracing is enabled.

### Stage 4: Pipes (`src/common/pipes/`)
- **Role:** Transformation and validation of incoming inputs.
- **Components:**
  - `PositiveIntPipe` (`positive-int.pipe.ts`): Extends `ParseIntPipe`. Parses string route parameters (e.g., `:id`, `:productId`) into positive integers (`>= 1`). Throws `400 Bad Request` if NaN or non-positive.
  - `TracedValidationPipe` (`traced-validation.pipe.ts`): Global pipe that validates incoming request bodies.

### Stage 5: Custom Param Decorators (`src/common/decorators/`)
- **`@CurrentUser()`** (`current-user.decorator.ts`): Injects the authenticated user cleanly into controller arguments (`@CurrentUser() user: AuthenticatedUser`), removing boilerplate manual token parsing from controllers.
- **`@Roles(...)`** (`roles.decorator.ts`): Declarative RBAC metadata for controller methods.
- **`@Public()`** (`public.decorator.ts`): Marks endpoints that skip authentication.

### Stage 6: Interceptors — Post-Handler (`src/common/interceptors/`)
- **`ResponseWrapperInterceptor`** (`response-wrapper.interceptor.ts`):
  - Automatically transforms all controller return values into the frontend-compatible JSON response:
    ```json
    {
      "success": true,
      "data": [ ... ],
      "requestId": "4c9472b5-e018-4952-b8ec-f23697eb1df0",
      "timestamp": "2026-11-28T12:20:00.000Z"
    }
    ```

### Stage 7: Exception Filter (`src/common/filters/http-exception.filter.ts`)
- **`HttpExceptionFilter`**:
  - Global filter catching any error thrown at any stage of the pipeline (middleware, guard, pipe, controller, or database).
  - Formats standard JSON errors:
    ```json
    {
      "success": false,
      "statusCode": 401,
      "error": "Unauthorized",
      "message": "Authentication token is required",
      "timestamp": "2026-11-28T12:20:00.000Z",
      "path": "/api/cart",
      "requestId": "4c9472b5-e018-4952-b8ec-f23697eb1df0"
    }
    ```

---

## 3. Global Registration & Application Configuration

The complete pipeline is wired together cleanly in `AppModule` (`src/app.module.ts`) and configured in `main.ts`:

```typescript
// src/app.module.ts
@Module({
  imports: [CommonModule, UsersModule, AuthModule, ProductsModule, CartModule, OrdersModule, ReviewsModule],
  providers: [
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_PIPE, useClass: TracedValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: LifecycleTraceInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ResponseWrapperInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
```

```typescript
// src/main.ts
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors();
  app.setGlobalPrefix('api');
  app.useStaticAssets(join(__dirname, '..', 'public'));
  await app.listen(process.env.PORT || 3000);
}
```
