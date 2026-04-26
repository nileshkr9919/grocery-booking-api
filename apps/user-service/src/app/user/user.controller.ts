import {Controller} from '@nestjs/common';
import {MessagePattern, Payload} from '@nestjs/microservices';
import {UserService} from './user.service';
import {MessagePatterns} from '@order-management-api/shared';
import {CreateUserDto} from '@order-management-api/shared';

@Controller()
export class UserController {
  constructor(private readonly userService: UserService) {}

  @MessagePattern(MessagePatterns.USER_CREATE)
  async createUser(@Payload() createUserDto: CreateUserDto) {
    return this.userService.create(createUserDto);
  }

  @MessagePattern(MessagePatterns.USER_GET)
  async getUser(@Payload() data: {email?: string; id?: string} | string) {
    if (typeof data === 'string') {
      return this.userService.findOne(data);
    }
    if (data.email) {
      return this.userService.findByEmail(data.email);
    }
    return this.userService.findOne(data.id!);
  }

  @MessagePattern(MessagePatterns.USER_GET_ALL)
  async getAllUsers(@Payload() data?: {page?: number; limit?: number}) {
    return this.userService.findAll(data?.page, data?.limit);
  }

  @MessagePattern(MessagePatterns.USER_UPDATE)
  async updateUser(
    @Payload() data: {id: string; updates: Partial<CreateUserDto>},
  ) {
    return this.userService.update(data.id, data.updates);
  }

  @MessagePattern(MessagePatterns.USER_DELETE)
  async deleteUser(@Payload() id: string) {
    return this.userService.remove(id);
  }
}
