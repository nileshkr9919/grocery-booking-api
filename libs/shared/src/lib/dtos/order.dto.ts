import {
  IsUUID,
  IsArray,
  IsNumber,
  IsEnum,
  IsDate,
  IsOptional,
  IsString,
  ValidateNested,
  Min,
} from 'class-validator';
import {Type} from 'class-transformer';
import {OrderStatus, OrderItemStatus} from '../enums';
import {OrderItem} from '../entities/order.entity';
import {ApiProperty} from '@nestjs/swagger';

export class CreateOrderItemDto {
  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Product ID',
  })
  @IsUUID()
  productId!: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Optional variant ID',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  variantId?: string;

  @ApiProperty({example: 2, description: 'Quantity of the item', minimum: 1})
  @IsNumber()
  @Min(1)
  quantity!: number;
}

export class CreateOrderDto {
  @ApiProperty({
    type: [CreateOrderItemDto],
    example: [
      {
        productId: '123e4567-e89b-12d3-a456-426614174000',
        quantity: 2,
      },
    ],
    description: 'List of order items',
  })
  @IsArray()
  @ValidateNested({each: true})
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Delivery address ID',
  })
  @IsUUID()
  addressId!: string;

  @ApiProperty({
    example: 'SAVE20',
    description: 'Optional coupon code',
    required: false,
  })
  @IsString()
  @IsOptional()
  couponCode?: string;
}

export class UpdateOrderStatusDto {
  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Order ID',
  })
  @IsUUID()
  orderId!: string;

  @ApiProperty({
    enum: OrderStatus,
    example: OrderStatus.PENDING,
    description: 'New order status',
  })
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}

export class OrderResponseDto {
  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Order ID',
  })
  @IsUUID()
  id!: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'User ID',
  })
  @IsUUID()
  userId!: string;

  @ApiProperty({type: [OrderItem], description: 'Order items'})
  @IsArray()
  @ValidateNested({each: true})
  @Type(() => OrderItem)
  items!: OrderItem[];

  @ApiProperty({example: 100.00, description: 'Subtotal before discounts', minimum: 0})
  @IsNumber()
  @Min(0)
  subtotalAmount!: number;

  @ApiProperty({example: 10.00, description: 'Discount amount', minimum: 0})
  @IsNumber()
  @Min(0)
  discountAmount!: number;

  @ApiProperty({example: 9.00, description: 'Tax amount', minimum: 0})
  @IsNumber()
  @Min(0)
  taxAmount!: number;

  @ApiProperty({example: 5.00, description: 'Delivery charges', minimum: 0})
  @IsNumber()
  @Min(0)
  deliveryAmount!: number;

  @ApiProperty({example: 104.00, description: 'Total order amount', minimum: 0})
  @IsNumber()
  @Min(0)
  totalAmount!: number;

  @ApiProperty({example: 'INR', description: 'Currency code'})
  @IsString()
  currency!: string;

  @ApiProperty({
    enum: OrderStatus,
    example: OrderStatus.PENDING,
    description: 'Order status',
  })
  @IsEnum(OrderStatus)
  status!: OrderStatus;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Idempotency key',
  })
  @IsUUID()
  idempotencyKey!: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Delivery address ID',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  deliveryAddressId?: string;

  @ApiProperty({
    example: 'SAVE20',
    description: 'Applied coupon code',
    required: false,
  })
  @IsString()
  @IsOptional()
  couponCode?: string;

  @ApiProperty({
    example: '2024-04-15T12:00:00Z',
    description: 'Estimated delivery date',
    required: false,
  })
  @IsDate()
  @IsOptional()
  estimatedDeliveryAt?: Date;

  @ApiProperty({
    example: '2024-04-15T12:00:00Z',
    description: 'Actual delivery date',
    required: false,
  })
  @IsDate()
  @IsOptional()
  deliveredAt?: Date;

  @ApiProperty({
    example: '2024-04-15T12:00:00Z',
    description: 'Order creation timestamp',
  })
  @IsDate()
  createdAt!: Date;

  @ApiProperty({
    example: '2024-04-15T12:00:00Z',
    description: 'Order last update timestamp',
  })
  @IsDate()
  updatedAt!: Date;

  @ApiProperty({
    example: 1,
    description: 'Version for optimistic concurrency control',
  })
  @IsNumber()
  version!: number;
}
