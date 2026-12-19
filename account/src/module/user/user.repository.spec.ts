import type { Repository } from 'typeorm';
import type { UserEntity } from './entities/user.entity.js';
import { UserRepository } from './user.repository.js';

describe('UserRepository.qb', () => {
  let andWhereMock: ReturnType<typeof vi.fn>;
  let takeMock: ReturnType<typeof vi.fn>;
  let skipMock: ReturnType<typeof vi.fn>;
  let userRepository: UserRepository;

  beforeEach(() => {
    andWhereMock = vi.fn().mockReturnThis();
    takeMock = vi.fn().mockReturnThis();
    skipMock = vi.fn().mockReturnThis();

    const queryBuilder = {
      andWhere: andWhereMock,
      take: takeMock,
      skip: skipMock,
    };

    const ormRepository = {
      createQueryBuilder: vi.fn().mockReturnValue(queryBuilder),
    } as unknown as Repository<UserEntity>;

    userRepository = new UserRepository(ormRepository);
  });

  it('adds login condition when login filter is provided', () => {
    userRepository.qb({ login: 'petr_sidorov' });

    expect(andWhereMock).toHaveBeenCalledWith('user.login = :login', {
      login: 'petr_sidorov',
    });
  });

  it('does not add login condition when login filter is omitted', () => {
    userRepository.qb({});

    expect(andWhereMock).not.toHaveBeenCalled();
  });
});
