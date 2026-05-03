import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { Order } from '@order-management-api/shared';

@Entity('order_delivery_addresses')
@Index(['orderId'], { unique: true })
export class OrderDeliveryAddress {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', unique: true })
  orderId!: string;

  @OneToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order?: Order;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'varchar' })
  phone!: string;

  @Column({ type: 'varchar' })
  addressLine1!: string;

  @Column({ type: 'varchar', nullable: true })
  addressLine2!: string | null;

  @Column({ type: 'varchar' })
  city!: string;

  @Column({ type: 'varchar' })
  state!: string;

  @Column({ type: 'varchar' })
  country!: string;

  @Column({ type: 'varchar' })
  pincode!: string;

  @Column({ type: 'decimal', precision: 10, scale: 6, nullable: true })
  latitude!: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 6, nullable: true })
  longitude!: number | null;

  @CreateDateColumn()
  createdAt?: Date;
}
