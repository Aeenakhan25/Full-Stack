import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { Product } from './product.entity';
import { PRODUCT_SEED } from './products.seed';
import { CATEGORIES } from '../common/constants';
import { optionalString, requireInt, requireNumber, requireObject, requireOneOf, requireString } from '../common/validation';

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(@InjectRepository(Product) private readonly repo: Repository<Product>) {}

  async onModuleInit() {
    if ((await this.repo.count()) === 0) await this.repo.save(PRODUCT_SEED.map((p) => this.repo.create(p)));
  }

  categories() { return CATEGORIES; }

  findAll(category?: string, search?: string) {
    const where: FindOptionsWhere<Product> = {};
    if (category) where.category = requireOneOf(category, 'category', CATEGORIES);
    if (search && search.trim()) where.name = ILike(`%${search.trim()}%`);
    return this.repo.find({ where, order: { id: 'ASC' } });
  }

  async findOne(id: number) {
    const product = await this.repo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  create(body: unknown) {
    const b = requireObject(body);
    return this.repo.save(
      this.repo.create({
        name: requireString(b.name, 'name', 1, 120),
        price: requireNumber(b.price, 'price', 0.01),
        category: requireOneOf(b.category, 'category', CATEGORIES),
        description: requireString(b.description, 'description', 1, 2000),
        imageUrl: optionalString(b.imageUrl, 'imageUrl', 500),
        stock: b.stock === undefined ? 10 : requireInt(b.stock, 'stock'),
      }),
    );
  }

  async update(id: number, body: unknown) {
    const b = requireObject(body);
    const product = await this.findOne(id);
    if (b.name !== undefined) product.name = requireString(b.name, 'name', 1, 120);
    if (b.price !== undefined) product.price = requireNumber(b.price, 'price', 0.01);
    if (b.category !== undefined) product.category = requireOneOf(b.category, 'category', CATEGORIES);
    if (b.description !== undefined) product.description = requireString(b.description, 'description', 1, 2000);
    if (b.imageUrl !== undefined) product.imageUrl = optionalString(b.imageUrl, 'imageUrl', 500);
    if (b.stock !== undefined) product.stock = requireInt(b.stock, 'stock');
    return this.repo.save(product);
  }

  async remove(id: number) {
    const product = await this.findOne(id);
    await this.repo.remove(product);
    return { deleted: true };
  }
}
