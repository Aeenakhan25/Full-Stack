import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';
import { hashPassword } from '../auth/password.util';

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  /** Seeds a default admin so POST /products can be used right away. */
  async onModuleInit() {
    const email = (process.env.ADMIN_EMAIL || 'admin@chordmasters.com').toLowerCase();
    if (await this.findByEmail(email)) return;
    await this.create({
      firstName: 'Store',
      lastName: 'Admin',
      email,
      passwordHash: hashPassword(process.env.ADMIN_PASSWORD || 'Admin@123'),
      role: 'admin',
    });
  }

  findById(id: number) { return this.repo.findOne({ where: { id } }); }
  findByEmail(email: string) { return this.repo.findOne({ where: { email } }); }
  create(data: Partial<User>) { return this.repo.save(this.repo.create(data)); }

  toPublic(user: User) {
    const { passwordHash, ...rest } = user;
    return rest;
  }
}
