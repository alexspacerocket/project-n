import * as crypto from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon from 'argon2';
import type { UserEntity } from './entities/user.entity.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

describe('UserService.verification', () => {
  let service: UserService;
  let userRepository: { findByLogin: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    userRepository = {
      findByLogin: vi.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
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
});
