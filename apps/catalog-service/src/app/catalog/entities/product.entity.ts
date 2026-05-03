import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToOne,
  OneToMany,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { InventoryItem } from './inventory-item.entity';
import { ProductImage } from './product-image.entity';
import { ProductVariant } from './product-variant.entity';
import { Vendor } from './vendor.entity';
import { Category } from './category.entity';
import { Brand } from './brand.entity';

@Entity('products')
@Index(['vendorId'])
@Index(['categoryId'])
@Index(['brandId'])
@Index(['slug'], { unique: true })
@Index(['sku'], { unique: true })
@Index(['isApproved'])
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: true })
  vendorId!: string | null;

  @ManyToOne(() => Vendor, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'vendorId' })
  vendor?: Vendor | null;

  @Column({ type: 'uuid', nullable: true })
  categoryId!: string | null;

  @ManyToOne(() => Category, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'categoryId' })
  category?: Category | null;

  @Column({ type: 'uuid', nullable: true })
  brandId!: string | null;

  @ManyToOne(() => Brand, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brandId' })
  brand?: Brand | null;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'varchar', unique: true })
  slug!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'varchar', unique: true, nullable: true })
  sku!: string | null;

  @Column({ type: 'varchar', nullable: true })
  barcode!: string | null;

  @Column('decimal', { precision: 10, scale: 2 })
  price!: number;

  @Column('decimal', { precision: 10, scale: 2 })
  mrp!: number;

  @Column({ type: 'varchar', default: 'INR' })
  currency!: string;

  @Column({ type: 'varchar' })
  unit!: string;

  @Column({ type: 'decimal', nullable: true })
  weight!: number | null;

  @Column({ type: 'boolean', default: false })
  isApproved!: boolean;

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 0 })
  avgRating!: number;

  @Column({ type: 'int', default: 0 })
  totalReviews!: number;

  @Column({ type: 'int', default: 0 })
  totalSold!: number;

  @OneToOne(() => InventoryItem, inv => inv.product, { cascade: true, eager: true })
  @JoinColumn()
  inventory?: InventoryItem;

  @OneToMany(() => ProductImage, img => img.product, { cascade: true })
  images?: ProductImage[];

  @OneToMany(() => ProductVariant, variant => variant.product, { cascade: true })
  variants?: ProductVariant[];

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;

  @DeleteDateColumn()
  deletedAt?: Date | null;
}
