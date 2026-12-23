import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('reviews')
export class Review {
  @PrimaryGeneratedColumn() id: number;
  @Column() authorName: string;
  @Column({ type: 'float' }) rating: number;
  @Column({ type: 'text' }) comment: string;
  @Column({ type: 'integer', nullable: true }) userId: number | null;
  @CreateDateColumn() createdAt: Date;
}
