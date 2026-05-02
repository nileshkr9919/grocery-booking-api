import {Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn, OneToOne, Index, VersionColumn} from 'typeorm';
import {Product} from './product.entity';

@Entity('inventory_items')
@Index(['availableQuantity'])
@Index(['productId'], {unique: true})
export class InventoryItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({unique: true})
  productId!: string;

  @OneToOne(() => Product, p => p.inventory)
  product?: Product;

  @Column({default: 0})
  availableQuantity!: number;

  @Column({default: 0})
  reservedQuantity!: number;

  @VersionColumn()
  version!: number;

  @UpdateDateColumn()
  updatedAt?: Date;
}
