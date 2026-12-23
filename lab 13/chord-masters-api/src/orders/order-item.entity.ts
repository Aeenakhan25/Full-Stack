import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Order } from './order.entity';

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn() id: number;
  @ManyToOne(() => Order, (o) => o.items, { onDelete: 'CASCADE', nullable: false }) order: Order;
  @Column({ type: 'integer' }) productId: number;
  @Column() productName: string;
  @Column({ type: 'float' }) unitPrice: number;
  @Column({ type: 'integer' }) quantity: number;
}
