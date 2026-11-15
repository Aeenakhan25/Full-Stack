import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JWT_SECRET } from '../common/constants';

@Module({
  imports: [UsersModule, JwtModule.register({ secret: JWT_SECRET, signOptions: { expiresIn: 60 * 60 * 24 * 7 } })],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
