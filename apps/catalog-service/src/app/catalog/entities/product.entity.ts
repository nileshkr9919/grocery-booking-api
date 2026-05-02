import {Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToOne, JoinColumn} from 'typeorm';
import {InventoryItem} from './inventory-item.entity';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({nullable: true})
  description?: string;

  @Column('decimal', {precision: 10, scale: 2})
  price!: number;

  @Column()
  unit!: string;

  @Column('text', {array: true, default: []})
  categories!: string[];

  @OneToOne(() => InventoryItem, inv => inv.product, {cascade: true, eager: true})
  @JoinColumn()
  inventory?: InventoryItem;

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
