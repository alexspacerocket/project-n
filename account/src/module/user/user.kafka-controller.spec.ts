import { Test } from '@nestjs/testing';
import { TransactionType } from '@project-n/shared';
import { UserKafkaController } from './user.kafka-controller.js';
import { UserService } from './user.service.js';

describe('UserKafkaController', () => {
  let controller: UserKafkaController;
  let handleTransactionSavedMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    handleTransactionSavedMock = vi.fn().mockResolvedValue(undefined);

    const moduleRef = await Test.createTestingModule({
      controllers: [UserKafkaController],
      providers: [
        {
          provide: UserService,
          useValue: {
            handleTransactionSaved: handleTransactionSavedMock,
          },
        },
      ],
    }).compile();

    controller = moduleRef.get(UserKafkaController);
  });

  it('delegates handleTransactionSaved to userService.handleTransactionSaved', async () => {
    const message = {
      transactionId: 'tx-1',
      userId: 'user-1',
      amount: '500',
      transactionType: TransactionType.DEPOSIT,
    };

    await controller.handleTransactionSaved(message);

    expect(handleTransactionSavedMock).toHaveBeenCalledWith(message);
  });
});
