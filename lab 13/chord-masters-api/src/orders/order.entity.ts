import { Column, CreateDateColumn, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';
import { OrderItem } from './order-item.entity';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn() id: number;
  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false }) user: User;
  @OneToMany(() => OrderItem, (i) => i.order, { cascade: true, eager: true }) items: OrderItem[];

  @Column({ type: 'float' }) subtotal: number;
  @Column({ type: 'float' }) shipping: number;
  @Column({ type: 'float' }) total: number;
  @Column({ type: 'varchar', default: 'paid' }) status: string;

  @Column() firstName: string;
  @Column() lastName: string;
  @Column() address: string;
  @Column() city: string;
  @Column() zipCode: string;
  @Column() cardLast4: string; // full card data is never stored

  @CreateDateColumn() createdAt: Date;
}
