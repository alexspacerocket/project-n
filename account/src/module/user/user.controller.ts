import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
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
import { ApiBearerAuth } from '@nestjs/swagger';
import { UserPolicy } from '../security/user.policy.js';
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

@ApiBearerAuth()
@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Public()
  @Post()
  create(@Body({ schema: createUserSchema }) body: CreateUserInput) {
    return this.userService.create(body);
  }

  @Can(UserPolicy, 'internalOnly')
  @Post('/balance')
  @HttpCode(HttpStatus.OK)
  balance(@Body({ schema: changeBalanceSchema }) body: ChangeBalanceInput): Promise<void> {
    return this.userService.changeBalance(body);
  }

  @Can(UserPolicy, 'listUsers')
  @Get()
  findAll(
    @Query({ schema: getUsersFilterSchema }) query: GetUsersFilterInput,
  ): Promise<{ items: UserResponse[]; total: number }> {
    return this.userService.findAll(query);
  }

  @Can(UserPolicy, 'internalOnly')
  @Post('/verification')
  @HttpCode(HttpStatus.OK)
  verification(@Body({ schema: signInSchema }) body: SignInInput): Promise<boolean> {
    return this.userService.verification(body);
  }

  @Can(UserPolicy, 'readOwn', (context) => [context.switchToHttp().getRequest().params.id])
  @Get(':id')
  findOne(@Param('id', { schema: userIdParamSchema }) id: string): Promise<UserResponse> {
    return this.userService.findOne(id);
  }

  @Can(UserPolicy, 'updateOwn', (context) => [context.switchToHttp().getRequest().params.id])
  @Patch(':id')
  update(
    @Param('id', { schema: userIdParamSchema }) id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUserInput,
  ) {
    return this.userService.update(id, body);
  }

  @Can(UserPolicy, 'deleteOwn', (context) => [context.switchToHttp().getRequest().params.id])
  @Delete(':id')
  remove(@Param('id', { schema: userIdParamSchema }) id: string) {
    return this.userService.remove(id);
  }
}
