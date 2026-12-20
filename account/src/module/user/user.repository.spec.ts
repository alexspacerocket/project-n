import type { Repository } from 'typeorm';
import type { UserEntity } from './entities/user.entity.js';
import { UserRepository } from './user.repository.js';

describe('UserRepository', () => {
  let whereMock: ReturnType<typeof vi.fn>;
  let andWhereMock: ReturnType<typeof vi.fn>;
  let getOneMock: ReturnType<typeof vi.fn>;
  let takeMock: ReturnType<typeof vi.fn>;
  let skipMock: ReturnType<typeof vi.fn>;
  let updateMock: ReturnType<typeof vi.fn>;
  let userRepository: UserRepository;

  beforeEach(() => {
    whereMock = vi.fn().mockReturnThis();
    andWhereMock = vi.fn().mockReturnThis();
    getOneMock = vi.fn().mockResolvedValue(null);
    takeMock = vi.fn().mockReturnThis();
    skipMock = vi.fn().mockReturnThis();
    updateMock = vi.fn().mockResolvedValue(undefined);

    const queryBuilder = {
      where: whereMock,
      andWhere: andWhereMock,
      getOne: getOneMock,
      take: takeMock,
      skip: skipMock,
    };

    const ormRepository = {
      createQueryBuilder: vi.fn().mockReturnValue(queryBuilder),
      update: updateMock,
    } as unknown as Repository<UserEntity>;

    userRepository = new UserRepository(ormRepository);
  });

  describe('qb', () => {
    it('adds isDeleted=false and login condition when login filter is provided', () => {
      userRepository.qb({ login: 'petr_sidorov' });

      expect(andWhereMock).toHaveBeenCalledWith('user.isDeleted = :isDeleted', {
        isDeleted: false,
      });
      expect(andWhereMock).toHaveBeenCalledWith('user.login = :login', {
        login: 'petr_sidorov',
      });
    });

    it('always adds isDeleted=false and omits login condition when login filter is omitted', () => {
      userRepository.qb({});

      expect(andWhereMock).toHaveBeenCalledTimes(1);
      expect(andWhereMock).toHaveBeenCalledWith('user.isDeleted = :isDeleted', {
        isDeleted: false,
      });
    });
  });

  it('soft deletes user by setting isDeleted to true', async () => {
    await userRepository.deleteUser('user-1');

    expect(updateMock).toHaveBeenCalledWith({ userId: 'user-1' }, { isDeleted: true });
  });

  it('updateUser strips balance and isDeleted and filters active users', async () => {
    await userRepository.updateUser({
      userId: 'user-1',
      firstName: 'Иван',
      balance: '999999',
      isDeleted: true,
    });

    expect(updateMock).toHaveBeenCalledWith(
      { userId: 'user-1', isDeleted: false },
      { firstName: 'Иван' },
    );
  });

  it('changeBalance updates balance only for active user', async () => {
    await userRepository.changeBalance({ userId: 'user-1', balance: '1500' });

    expect(updateMock).toHaveBeenCalledWith(
      { userId: 'user-1', isDeleted: false },
      { balance: '1500' },
    );
  });

  it('checkExistUser groups login/phone OR condition with isDeleted=false', async () => {
    getOneMock.mockResolvedValue({ userId: 'user-1' });

    const exists = await userRepository.checkExistUser({
      login: 'petr_sidorov',
      phone: '9001001234',
    });

    expect(whereMock).toHaveBeenCalledWith('(user.login = :login OR user.phone = :phone)', {
      login: 'petr_sidorov',
      phone: '9001001234',
    });
    expect(andWhereMock).toHaveBeenCalledWith('user.isDeleted = :isDeleted', {
      isDeleted: false,
    });
    expect(exists).toBe(true);
  });
});
