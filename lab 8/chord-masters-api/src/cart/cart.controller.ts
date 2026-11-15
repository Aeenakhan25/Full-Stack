import { Body, Controller, Delete, Get, Headers, Param, Patch, Post } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { parseId } from '../common/validation';
import { CartService } from './cart.service';

@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService, private readonly auth: AuthService) {}

  @Get()
  async get(@Headers('authorization') authorization: string) {
    const user = await this.auth.authenticate(authorization);
    return this.cart.getCart(user.id);
  }

  @Post('items')
  async add(@Headers('authorization') authorization: string, @Body() body: unknown) {
    const user = await this.auth.authenticate(authorization);
    return this.cart.addItem(user.id, body);
  }

  @Patch('items/:productId')
  async update(@Headers('authorization') authorization: string, @Param('productId') productId: string, @Body() body: unknown) {
    const user = await this.auth.authenticate(authorization);
    return this.cart.updateQuantity(user.id, parseId(productId, 'productId'), body);
  }

  @Delete('items/:productId')
  async remove(@Headers('authorization') authorization: string, @Param('productId') productId: string) {
    const user = await this.auth.authenticate(authorization);
    return this.cart.removeItem(user.id, parseId(productId, 'productId'));
  }

  @Delete()
  async clear(@Headers('authorization') authorization: string) {
    const user = await this.auth.authenticate(authorization);
    return this.cart.clear(user.id);
  }
}
