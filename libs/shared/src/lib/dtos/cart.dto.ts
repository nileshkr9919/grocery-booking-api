import { IsUUID, IsNumber, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class CartItemDto {
  @IsUUID()
  groceryItemId!: string;

  @IsNumber()
  @Min(1)
  quantity!: number;
}

export class AddToCartDto {
  @ValidateNested()
  @Type(() => CartItemDto)
  item!: CartItemDto;
}

export class RemoveFromCartDto {
  @IsUUID()
  groceryItemId!: string;
}

export interface CartItem {
  groceryItemId: string;
  quantity: number;
  addedAt: string;
}

export interface Cart {
  userId: string;
  items: CartItem[];
  updatedAt: string;
}
