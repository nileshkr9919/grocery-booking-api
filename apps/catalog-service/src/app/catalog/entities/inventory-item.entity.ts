import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
  CreateDateColumn,
  OneToOne,
  Index,
  VersionColumn,
} from 'typeorm';
import { Product } from './product.entity';

@Entity('inventory_items')
@Index(['availableQuantity'])
@Index(['productId'], { unique: true })
export class InventoryItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  productId!: string;

  @OneToOne(() => Product, p => p.inventory)
  product?: Product;

  @Column({ default: 0 })
  totalQuantity!: number;

  @Column({ default: 0 })
  availableQuantity!: number;

  @Column({ default: 0 })
  reservedQuantity!: number;

  @Column({ default: 0 })
  damagedQuantity!: number;

  @Column({ type: 'int', default: 10 })
  lowStockThreshold!: number;

  @VersionColumn()
  version!: number;

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
