import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CartItem } from '../cart/cart-item.entity';
import { Product } from '../products/product.entity';
import { Order } from './order.entity';
import { OrderItem } from './order-item.entity';
import { SHIPPING_FEE } from '../common/constants';
import { requireObject, requireString, round2 } from '../common/validation';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly repo: Repository<Order>,
    private readonly dataSource: DataSource,
  ) {}

  /** Turns the user's cart into an order (shipping + payment details from checkout.html). */
  async checkout(userId: number, body: unknown) {
    const b = requireObject(body);
    const shipping = {
      firstName: requireString(b.firstName, 'firstName', 1, 60),
      lastName: requireString(b.lastName, 'lastName', 1, 60),
      address: requireString(b.address, 'address', 3, 200),
      city: requireString(b.city, 'city', 1, 100),
      zipCode: requireString(b.zipCode, 'zipCode', 3, 12),
    };
    const cardLast4 = this.validateCard(b.cardNumber, b.expiry, b.cvc);

    const orderId = await this.dataSource.transaction(async (manager) => {
      const cartItems = await manager.find(CartItem, { where: { user: { id: userId } } });
      if (!cartItems.length) throw new BadRequestException('Your cart is empty');

      let subtotal = 0;
      const items: OrderItem[] = [];
      for (const ci of cartItems) {
        const product = await manager.findOne(Product, { where: { id: ci.product.id } });
        if (!product || product.stock < ci.quantity) {
          throw new BadRequestException(`"${ci.product.name}" does not have enough stock`);
        }
        product.stock -= ci.quantity;
        await manager.save(product);
        subtotal += product.price * ci.quantity;
        items.push(manager.create(OrderItem, { productId: product.id, productName: product.name, unitPrice: product.price, quantity: ci.quantity }));
      }
      subtotal = round2(subtotal);

      const order = await manager.save(
        manager.create(Order, { user: { id: userId } as any, items, subtotal, shipping: SHIPPING_FEE, total: round2(subtotal + SHIPPING_FEE), status: 'paid', cardLast4, ...shipping }),
      );
      await manager.remove(cartItems);
      return order.id;
    });

    return this.findOne(userId, orderId);
  }

  findAll(userId: number) {
    return this.repo.find({ where: { user: { id: userId } }, order: { id: 'DESC' } });
  }

  async findOne(userId: number, id: number) {
    const order = await this.repo.findOne({ where: { id, user: { id: userId } } });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  /** Format checks only — plug a real payment provider (Stripe, etc.) in here. */
  private validateCard(cardNumber: unknown, expiry: unknown, cvc: unknown): string {
    const digits = requireString(cardNumber, 'cardNumber').replace(/\s+/g, '');
    if (!/^\d{13,19}$/.test(digits)) throw new BadRequestException('cardNumber is invalid');

    const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(requireString(expiry, 'expiry'));
    if (!m) throw new BadRequestException('expiry must be in MM/YY format');
    const month = Number(m[1]);
    const year = 2000 + Number(m[2]);
    if (month < 1 || month > 12) throw new BadRequestException('expiry month is invalid');
    const now = new Date();
    if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
      throw new BadRequestException('card has expired');
    }
    if (!/^\d{3,4}$/.test(requireString(cvc, 'cvc'))) throw new BadRequestException('cvc is invalid');
    return digits.slice(-4);
  }
}
