import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  VersionColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { UserLoyaltyTier } from './user-loyalty-tier.enum';

export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

@Entity('users')
@Index(['email'], { unique: true })
@Index(['phone'], { unique: true, where: 'phone IS NOT NULL' })
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  password!: string;

  @Column({ type: 'varchar', nullable: true })
  firstName!: string | null;

  @Column({ type: 'varchar', nullable: true })
  lastName!: string | null;

  @Column({ type: 'varchar', unique: true, nullable: true })
  phone!: string | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.USER,
  })
  role!: UserRole;

  @Column({ type: 'boolean', default: false })
  isVerified!: boolean;

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ type: 'int', default: 0 })
  loyaltyPoints!: number;

  @Column({
    type: 'enum',
    enum: UserLoyaltyTier,
    default: UserLoyaltyTier.BRONZE,
  })
  loyaltyTier!: UserLoyaltyTier;

  @Column({ type: 'timestamp', nullable: true })
  lastLoginAt!: Date | null;

  @OneToMany('Address', 'user')
  addresses?: any[];

  @OneToMany('Session', 'user')
  sessions?: any[];

  @OneToMany('OtpRecord', 'user')
  otpRecords?: any[];

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;

  @DeleteDateColumn()
  deletedAt?: Date | null;

  @VersionColumn()
  version!: number;
}
