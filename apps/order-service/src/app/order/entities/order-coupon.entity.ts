import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { Order } from '@order-management-api/shared';
import { Coupon } from './coupon.entity';

@Entity('order_coupons')
@Index(['orderId'])
@Index(['couponId'])
export class OrderCoupon {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  orderId!: string;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order?: Order;

  @Column({ type: 'uuid' })
  couponId!: string;

  @ManyToOne(() => Coupon, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'couponId' })
  coupon?: Coupon;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  discountAmount!: number;

  @CreateDateColumn()
  createdAt?: Date;
}
