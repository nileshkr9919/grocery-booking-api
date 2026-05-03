import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Product } from './product.entity';

@Entity('search_index')
@Index(['productId'], { unique: true })
@Index(['popularity'])
@Index(['updatedAt'])
export class SearchIndex {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', unique: true })
  productId!: string;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'productId' })
  product?: Product;

  @Column({ type: 'int', default: 0 })
  popularity!: number;

  @UpdateDateColumn()
  updatedAt?: Date;
}
