import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { User } from '../users/user.entity';
import { hashPassword, verifyPassword } from './password.util';
import { requireEmail, requireObject, requireString } from '../common/validation';

@Injectable()
export class AuthService {
  constructor(private readonly users: UsersService, private readonly jwt: JwtService) {}

  async signup(body: unknown) {
    const b = requireObject(body);
    const firstName = requireString(b.firstName, 'firstName', 1, 60);
    const lastName = requireString(b.lastName, 'lastName', 1, 60);
    const email = requireEmail(b.email);
    const password = requireString(b.password, 'password', 8, 128);

    if (await this.users.findByEmail(email)) throw new ConflictException('Email is already registered');

    const user = await this.users.create({ firstName, lastName, email, passwordHash: hashPassword(password), role: 'customer' });
    return this.buildSession(user);
  }

  async login(body: unknown) {
    const b = requireObject(body);
    const email = requireEmail(b.email);
    const password = requireString(b.password, 'password');

    const user = await this.users.findByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.buildSession(user);
  }

  /** Resolves the user from an `Authorization: Bearer <token>` header value. */
  async authenticate(authHeader?: string): Promise<User> {
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) throw new UnauthorizedException('Missing bearer token');

    let payload: { sub: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    const user = await this.users.findById(payload.sub);
    if (!user) throw new UnauthorizedException('User no longer exists');
    return user;
  }

  async authenticateAdmin(authHeader?: string): Promise<User> {
    const user = await this.authenticate(authHeader);
    if (user.role !== 'admin') throw new ForbiddenException('Admin access required');
    return user;
  }

  async me(authHeader?: string) {
    return this.users.toPublic(await this.authenticate(authHeader));
  }

  private async buildSession(user: User) {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    });
    return { accessToken, user: this.users.toPublic(user) };
  }
}
