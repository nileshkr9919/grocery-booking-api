import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Order } from '@order-management-api/shared';

export enum Carrier {
  DELHIVERY = 'DELHIVERY',
  BLUEDART = 'BLUEDART',
  ECOM = 'ECOM',
  INTERNAL = 'INTERNAL',
}

@Entity('deliveries')
@Index(['orderId'], { unique: true })
@Index(['trackingNumber'])
export class Delivery {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', unique: true })
  orderId!: string;

  @OneToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order?: Order;

  @Column({ type: 'varchar', nullable: true })
  trackingNumber!: string | null;

  @Column({
    type: 'enum',
    enum: Carrier,
    default: Carrier.INTERNAL,
  })
  carrier!: Carrier;

  @Column({ type: 'varchar', nullable: true })
  status!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  estimatedDeliveryAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  deliveredAt!: Date | null;

  @Column({ type: 'jsonb', default: [] })
  trackingHistory!: Array<{
    status: string;
    timestamp: Date;
    location?: string;
  }>;

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
