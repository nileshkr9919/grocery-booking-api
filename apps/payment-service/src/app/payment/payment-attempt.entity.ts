import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { PaymentTransaction } from './payment-transaction.entity';

export enum AttemptStatus {
  INITIATED = 'INITIATED',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

@Entity('payment_attempts')
@Index(['transactionId'])
@Index(['attemptedAt'])
export class PaymentAttempt {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  transactionId!: string;

  @ManyToOne(() => PaymentTransaction, tx => tx.attempts, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'transactionId' })
  transaction?: PaymentTransaction;

  @Column('decimal', { precision: 10, scale: 2 })
  amount!: number;

  @Column({
    type: 'enum',
    enum: AttemptStatus,
  })
  status!: AttemptStatus;

  @Column({ type: 'jsonb' })
  providerResponse!: Record<string, unknown>;

  @CreateDateColumn()
  attemptedAt?: Date;
}
