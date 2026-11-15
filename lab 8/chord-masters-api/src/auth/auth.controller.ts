import { Body, Controller, Get, Headers, HttpCode, Post } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('signup')
  signup(@Body() body: unknown) { return this.auth.signup(body); }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown) { return this.auth.login(body); }

  @Get('me')
  me(@Headers('authorization') authorization?: string) { return this.auth.me(authorization); }
}
