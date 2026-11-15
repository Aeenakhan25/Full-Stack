import { Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { parseId } from '../common/validation';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService, private readonly auth: AuthService) {}

  @Post('checkout')
  async checkout(@Headers('authorization') authorization: string, @Body() body: unknown) {
    const user = await this.auth.authenticate(authorization);
    return this.orders.checkout(user.id, body);
  }

  @Get()
  async findAll(@Headers('authorization') authorization: string) {
    const user = await this.auth.authenticate(authorization);
    return this.orders.findAll(user.id);
  }

  @Get(':id')
  async findOne(@Headers('authorization') authorization: string, @Param('id') id: string) {
    const user = await this.auth.authenticate(authorization);
    return this.orders.findOne(user.id, parseId(id));
  }
}
