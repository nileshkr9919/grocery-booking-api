import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { Return } from './return.entity';

export enum ReturnItemCondition {
  GOOD = 'GOOD',
  DAMAGED = 'DAMAGED',
  MISSING = 'MISSING',
}

@Entity('return_items')
@Index(['returnId'])
@Index(['orderItemId'])
export class ReturnItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  returnId!: string;

  @ManyToOne(() => Return, return_ => return_.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'returnId' })
  return?: Return;

  @Column({ type: 'uuid' })
  orderItemId!: string;

  @Column({ type: 'int' })
  quantity!: number;

  @Column({
    type: 'enum',
    enum: ReturnItemCondition,
    default: ReturnItemCondition.GOOD,
  })
  condition!: ReturnItemCondition;

  @Column({ type: 'varchar', nullable: true })
  reason!: string | null;

  @CreateDateColumn()
  createdAt?: Date;
}
