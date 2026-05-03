import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Seller } from './seller.entity';

export enum PayoutStatus {
  PENDING = 'PENDING',
  PROCESSED = 'PROCESSED',
  ON_HOLD = 'ON_HOLD',
}

@Entity('seller_payouts')
@Index(['sellerId'])
@Index(['orderId'])
export class SellerPayout {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  sellerId!: string;

  @ManyToOne(() => Seller, seller => seller.payouts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sellerId' })
  seller?: Seller;

  @Column({ type: 'uuid', nullable: true })
  orderId!: string | null;

  @Column({ type: 'uuid', nullable: true })
  orderItemId!: string | null;

  @Column('decimal', { precision: 10, scale: 2 })
  grossAmount!: number;

  @Column('decimal', { precision: 10, scale: 2 })
  commission!: number;

  @Column('decimal', { precision: 10, scale: 2 })
  netAmount!: number;

  @Column({
    type: 'enum',
    enum: PayoutStatus,
    default: PayoutStatus.PENDING,
  })
  status!: PayoutStatus;

  @Column({ type: 'timestamp', nullable: true })
  processedAt!: Date | null;

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
