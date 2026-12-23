import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { Category } from '../common/constants';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn() id: number;
  @Column() name: string;
  @Column({ type: 'float' }) price: number;
  @Column({ type: 'varchar' }) category: Category;
  @Column({ type: 'text' }) description: string;
  @Column({ type: 'varchar', nullable: true }) imageUrl: string | null;
  @Column({ type: 'integer', default: 10 }) stock: number;
  @Column({ type: 'float', default: 0 }) rating: number;
  @CreateDateColumn() createdAt: Date;
}
