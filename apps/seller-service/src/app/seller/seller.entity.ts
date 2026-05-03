import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { SellerPayout } from './seller-payout.entity';
import { SellerPolicy } from './seller-policy.entity';

export enum SellerStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

@Entity('sellers')
@Index(['userId'], { unique: true })
export class Seller {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', unique: true })
  userId!: string;

  @Column({ type: 'varchar' })
  businessName!: string;

  @Column({ type: 'varchar', nullable: true })
  gstNumber!: string | null;

  @Column({ type: 'varchar', nullable: true })
  panNumber!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  bankDetails!: Record<string, unknown> | null;

  @Column({
    type: 'enum',
    enum: SellerStatus,
    default: SellerStatus.PENDING,
  })
  status!: SellerStatus;

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 0 })
  rating!: number;

  @Column('decimal', { precision: 15, scale: 2, default: 0 })
  totalRevenue!: number;

  @Column({ type: 'int', default: 0 })
  totalOrders!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  commissionRate!: number;

  @OneToMany(() => SellerPayout, payout => payout.seller)
  payouts?: SellerPayout[];

  @OneToMany(() => SellerPolicy, policy => policy.seller)
  policies?: SellerPolicy[];

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
