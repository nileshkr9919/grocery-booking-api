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
import { Seller } from './seller.entity';

@Entity('seller_policies')
@Index(['sellerId'], { unique: true })
export class SellerPolicy {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', unique: true })
  sellerId!: string;

  @OneToOne(() => Seller, seller => seller.policies, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sellerId' })
  seller?: Seller;

  @Column({ type: 'int', default: 7 })
  returnWindowDays!: number;

  @Column({ type: 'boolean', default: true })
  isReturnable!: boolean;

  @Column({ type: 'boolean', default: true })
  isCODAvailable!: boolean;

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
