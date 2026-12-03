import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { Role } from '../constants';
import { RequestWithContext } from '../interfaces/request-with-context.interface';

@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const traceEnabled = typeof process !== 'undefined' && process.env?.LIFECYCLE_TRACE === 'true';

    if (traceEnabled) {
      this.logger.log(
        `[${request?.requestId ?? 'no-id'}] 2b. Guard (RolesGuard) executing`,
      );
    }

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const user = request.user;
    if (!user || !requiredRoles.includes(user.role)) {
      if (traceEnabled) {
        this.logger.warn(
          `[${request?.requestId ?? 'no-id'}] 2b. Guard (RolesGuard) REJECTED -> 403`,
        );
      }
      throw new ForbiddenException(
        'You do not have permission to perform this action',
      );
    }

    return true;
  }
}
