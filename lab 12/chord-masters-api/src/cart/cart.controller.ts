import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { PositiveIntPipe } from '../common/pipes/positive-int.pipe';
import { CartService } from './cart.service';

@Controller('cart')
@UseGuards(JwtAuthGuard)
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.cart.getCart(user.id);
  }

  // Supports both POST /api/cart and POST /api/cart/items
  @Post()
  addRoot(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return this.cart.addItem(user.id, body);
  }

  @Post('items')
  add(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return this.cart.addItem(user.id, body);
  }

  // Supports both PATCH /api/cart/:productId and PATCH /api/cart/items/:productId
  @Patch(':productId')
  updateRoot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', PositiveIntPipe) productId: number,
    @Body() body: unknown,
  ) {
    return this.cart.updateQuantity(user.id, productId, body);
  }

  @Patch('items/:productId')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', PositiveIntPipe) productId: number,
    @Body() body: unknown,
  ) {
    return this.cart.updateQuantity(user.id, productId, body);
  }

  // Supports both DELETE /api/cart/:productId and DELETE /api/cart/items/:productId
  @Delete(':productId')
  removeRoot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', PositiveIntPipe) productId: number,
  ) {
    return this.cart.removeItem(user.id, productId);
  }

  @Delete('items/:productId')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', PositiveIntPipe) productId: number,
  ) {
    return this.cart.removeItem(user.id, productId);
  }

  @Delete()
  clear(@CurrentUser() user: AuthenticatedUser) {
    return this.cart.clear(user.id);
  }
}
