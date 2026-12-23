import 'dotenv/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import { CartItem } from '../cart/cart-item.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Order } from '../orders/order.entity';
import { Product } from '../products/product.entity';
import { Review } from '../reviews/review.entity';
import { User } from '../users/user.entity';
import { InitialSchema1733200000000 } from './migrations/1733200000000-InitialSchema';

export function buildDataSourceOptions(): DataSourceOptions {
  return {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'chordmasters',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    synchronize: false,
    entities: [User, Product, CartItem, Order, OrderItem, Review],
    migrations: [InitialSchema1733200000000],
  };
}

export const AppDataSource = new DataSource(buildDataSourceOptions());
