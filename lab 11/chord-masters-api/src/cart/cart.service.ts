import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartItem } from './cart-item.entity';
import { ProductsService } from '../products/products.service';
import { SHIPPING_FEE } from '../common/constants';
import { requireInt, requireObject, round2 } from '../common/validation';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartItem) private readonly repo: Repository<CartItem>,
    private readonly products: ProductsService,
  ) {}

  async getCart(userId: number) {
    const items = await this.repo.find({ where: { user: { id: userId } }, order: { id: 'ASC' } });
    const lines = items.map((i) => ({
      productId: i.product.id,
      name: i.product.name,
      imageUrl: i.product.imageUrl,
      price: i.product.price,
      quantity: i.quantity,
      lineTotal: round2(i.product.price * i.quantity),
      inStock: i.product.stock >= i.quantity,
    }));
    const subtotal = round2(lines.reduce((s, l) => s + l.lineTotal, 0));
    const shipping = lines.length ? SHIPPING_FEE : 0;
    return {
      items: lines,
      itemCount: lines.reduce((s, l) => s + l.quantity, 0),
      subtotal,
      shipping,
      total: round2(subtotal + shipping),
    };
  }

  async addItem(userId: number, body: unknown) {
    const b = requireObject(body);
    const productId = requireInt(b.productId, 'productId', 1);
    const quantity = b.quantity === undefined ? 1 : requireInt(b.quantity, 'quantity', 1, 100);
    const product = await this.products.findOne(productId);

    let item = await this.repo.findOne({ where: { user: { id: userId }, product: { id: productId } } });
    const newQty = (item?.quantity ?? 0) + quantity;
    if (newQty > product.stock) throw new BadRequestException(`Only ${product.stock} of "${product.name}" in stock`);

    if (item) item.quantity = newQty;
    else item = this.repo.create({ user: { id: userId } as any, product, quantity });
    await this.repo.save(item);
    return this.getCart(userId);
  }

  async updateQuantity(userId: number, productId: number, body: unknown) {
    const quantity = requireInt(requireObject(body).quantity, 'quantity', 0, 100);
    const item = await this.repo.findOne({ where: { user: { id: userId }, product: { id: productId } } });
    if (!item) throw new NotFoundException('Item is not in your cart');

    if (quantity === 0) await this.repo.remove(item);
    else {
      if (quantity > item.product.stock) throw new BadRequestException(`Only ${item.product.stock} in stock`);
      item.quantity = quantity;
      await this.repo.save(item);
    }
    return this.getCart(userId);
  }

  async removeItem(userId: number, productId: number) {
    const item = await this.repo.findOne({ where: { user: { id: userId }, product: { id: productId } } });
    if (!item) throw new NotFoundException('Item is not in your cart');
    await this.repo.remove(item);
    return this.getCart(userId);
  }

  async clear(userId: number) {
    const items = await this.repo.find({ where: { user: { id: userId } } });
    await this.repo.remove(items);
    return this.getCart(userId);
  }
}
