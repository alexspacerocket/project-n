import * as crypto from 'node:crypto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon from 'argon2';
import type { UserEntity } from './entities/user.entity.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

describe('UserService', () => {
  let service: UserService;
  let cacheManager: { del: ReturnType<typeof vi.fn> };
  let userRepository: {
    findByLogin: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    deleteUser: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    cacheManager = {
      del: vi.fn().mockResolvedValue(true),
    };
    userRepository = {
      findByLogin: vi.fn(),
      findById: vi.fn(),
      deleteUser: vi.fn().mockResolvedValue(undefined),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: CACHE_MANAGER,
          useValue: cacheManager,
        },
        {
          provide: UserRepository,
          useValue: userRepository,
        },
      ],
    }).compile();

    service = moduleRef.get(UserService);
  });

  it('returns true when password matches stored hash', async () => {
    const password = 'secretPassword123';
    const salt = crypto.randomBytes(32);
    const passwordHash = await argon.hash(password, { salt });
    const user: UserEntity = {
      userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
      phone: '9001001234',
      login: 'petr_sidorov',
      firstName: 'Петр',
      lastName: 'Сидоров',
      passwordHash,
      passwordSalt: salt.toString('hex'),
      balance: '0',
      isDeleted: false,
    };
    userRepository.findByLogin.mockResolvedValue(user);

    const result = await service.verification({
      login: user.login,
      password,
    });

    expect(userRepository.findByLogin).toHaveBeenCalledWith(user.login);
    expect(result).toBe(true);
  });

  it('returns false when password does not match stored hash', async () => {
    const salt = crypto.randomBytes(32);
    const passwordHash = await argon.hash('secretPassword123', { salt });
    const user: UserEntity = {
      userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
      phone: '9001001234',
      login: 'petr_sidorov',
      firstName: 'Петр',
      lastName: 'Сидоров',
      passwordHash,
      passwordSalt: salt.toString('hex'),
      balance: '0',
      isDeleted: false,
    };
    userRepository.findByLogin.mockResolvedValue(user);

    const result = await service.verification({
      login: user.login,
      password: 'wrongPassword',
    });

    expect(userRepository.findByLogin).toHaveBeenCalledWith(user.login);
    expect(result).toBe(false);
  });

  it('throws NotFoundException when user does not exist', async () => {
    userRepository.findByLogin.mockResolvedValue(null);

    await expect(
      service.verification({
        login: 'missing_user',
        password: 'secretPassword123',
      }),
    ).rejects.toThrow(new NotFoundException('User not found'));
  });

  it('remove deletes login from Redis before deleting user from database', async () => {
    const user: UserEntity = {
      userId: '518f7913-3668-4c0a-c0f1-c742e251acaf',
      phone: '9001001234',
      login: 'petr_sidorov',
      firstName: 'Петр',
      lastName: 'Сидоров',
      passwordHash: 'hash',
      passwordSalt: 'salt',
      balance: '0',
      isDeleted: false,
    };
    userRepository.findById.mockResolvedValue(user);

    await service.remove(user.userId);

    expect(userRepository.findById).toHaveBeenCalledWith(user.userId);
    expect(cacheManager.del).toHaveBeenCalledWith(user.login);
    expect(userRepository.deleteUser).toHaveBeenCalledWith(user.userId);
    expect(cacheManager.del.mock.invocationCallOrder[0]).toBeLessThan(
      userRepository.deleteUser.mock.invocationCallOrder[0],
    );
  });

  it('remove throws NotFoundException without touching Redis or database when user is missing', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(service.remove('missing-id')).rejects.toThrow(
      new NotFoundException('User not found'),
    );

    expect(cacheManager.del).not.toHaveBeenCalled();
    expect(userRepository.deleteUser).not.toHaveBeenCalled();
  });
});
