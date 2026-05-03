import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { Product } from './product.entity';

export enum InventoryAuditType {
  RESTOCK = 'RESTOCK',
  RESERVE = 'RESERVE',
  RELEASE = 'RELEASE',
  CONVERT = 'CONVERT',
  DAMAGE = 'DAMAGE',
}

@Entity('inventory_audit')
@Index(['productId'])
@Index(['createdAt'])
export class InventoryAudit {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  productId!: string;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'productId' })
  product?: Product;

  @Column({
    type: 'enum',
    enum: InventoryAuditType,
  })
  type!: InventoryAuditType;

  @Column({ type: 'int' })
  quantityBefore!: number;

  @Column({ type: 'int' })
  quantityDelta!: number;

  @Column({ type: 'int' })
  quantityAfter!: number;

  @Column({ type: 'uuid', nullable: true })
  orderId!: string | null;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @CreateDateColumn()
  createdAt?: Date;
}
