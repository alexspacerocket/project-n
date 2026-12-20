import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type ChangeBalanceInput,
  changeBalanceSchema,
  type CreateUserInput,
  createUserSchema,
  type GetUsersFilterInput,
  getUsersFilterSchema,
  type SignInInput,
  signInSchema,
  type UpdateUserInput,
  updateUserSchema,
  userIdParamSchema,
  type UserResponse,
} from './user.schemas.js';
import { UserService } from './user.service.js';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  create(@Body({ schema: createUserSchema }) body: CreateUserInput) {
    return this.userService.create(body);
  }

  @Post('/balance')
  @HttpCode(HttpStatus.OK)
  balance(@Body({ schema: changeBalanceSchema }) body: ChangeBalanceInput): Promise<void> {
    return this.userService.changeBalance(body);
  }

  @Get()
  findAll(
    @Query({ schema: getUsersFilterSchema }) query: GetUsersFilterInput,
  ): Promise<{ items: UserResponse[]; total: number }> {
    return this.userService.findAll(query);
  }

  @Post('/verification')
  @HttpCode(HttpStatus.OK)
  verification(@Body({ schema: signInSchema }) body: SignInInput): Promise<boolean> {
    return this.userService.verification(body);
  }

  @Get(':id')
  findOne(@Param('id', { schema: userIdParamSchema }) id: string): Promise<UserResponse> {
    return this.userService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: userIdParamSchema }) id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUserInput,
  ) {
    return this.userService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id', { schema: userIdParamSchema }) id: string) {
    return this.userService.remove(id);
  }
}
