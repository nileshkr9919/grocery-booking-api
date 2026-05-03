import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum CouponType {
  FLAT = 'FLAT',
  PERCENT = 'PERCENT',
  FREE_DELIVERY = 'FREE_DELIVERY',
}

@Entity('coupons')
@Index(['code'], { unique: true })
@Index(['isActive'])
export class Coupon {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', unique: true })
  code!: string;

  @Column({
    type: 'enum',
    enum: CouponType,
  })
  type!: CouponType;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  value!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  maxDiscount!: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  minOrderValue!: number;

  @Column({ type: 'int', nullable: true })
  usageLimit!: number | null;

  @Column({ type: 'int', default: 0 })
  usedCount!: number;

  @Column({ type: 'timestamp' })
  validFrom!: Date;

  @Column({ type: 'timestamp' })
  validTo!: Date;

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
