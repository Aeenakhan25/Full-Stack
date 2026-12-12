import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JWT_SECRET, Role } from '../constants';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { RequestWithContext } from '../interfaces/request-with-context.interface';

interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
  firstName?: string;
  lastName?: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const traceEnabled =
      typeof process !== 'undefined' && process.env?.LIFECYCLE_TRACE === 'true';

    if (traceEnabled) {
      this.logger.log(
        `[${request?.requestId ?? 'no-id'}] 2. Guard (JwtAuthGuard) executing`,
      );
    }

    const authHeader = (request?.headers?.authorization || request?.headers?.['Authorization']) as string | undefined;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      if (traceEnabled) {
        this.logger.warn(
          `[${request?.requestId ?? 'no-id'}] 2. Guard (JwtAuthGuard) REJECTED -> 401 (missing/malformed Bearer token)`,
        );
      }
      throw new UnauthorizedException('Authentication token is required');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Authentication token is required');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: JWT_SECRET,
      });

      request.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role || 'customer',
        firstName: payload.firstName,
        lastName: payload.lastName,
      };
      return true;
    } catch {
      if (traceEnabled) {
        this.logger.warn(
          `[${request?.requestId ?? 'no-id'}] 2. Guard (JwtAuthGuard) REJECTED -> 401 (invalid/expired token)`,
        );
      }
      throw new UnauthorizedException('Invalid or expired authentication token');
    }
  }
}
