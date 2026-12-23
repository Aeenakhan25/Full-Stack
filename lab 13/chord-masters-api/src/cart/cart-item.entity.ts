import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';

@Entity('cart_items')
@Unique(['user', 'product'])
export class CartItem {
  @PrimaryGeneratedColumn() id: number;
  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false }) user: User;
  @ManyToOne(() => Product, { onDelete: 'CASCADE', eager: true, nullable: false }) product: Product;
  @Column({ type: 'integer' }) quantity: number;
}
