import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { ReviewsService } from './reviews.service';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService, private readonly auth: AuthService) {}

  @Get()
  findAll() { return this.reviews.findAll(); }

  @Post()
  async create(@Headers('authorization') authorization: string, @Body() body: unknown) {
    const user = await this.auth.authenticate(authorization);
    return this.reviews.create(user, body);
  }
}
