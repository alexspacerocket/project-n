import { Test } from '@nestjs/testing';
import { TransactionKafkaController } from './transaction.kafka-controller.js';
import { TransactionService } from './transaction.service.js';
import { BalanceChangedStatus } from './transaction.types.js';

describe('TransactionKafkaController', () => {
  let controller: TransactionKafkaController;
  let updateStatusMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    updateStatusMock = vi.fn().mockResolvedValue(undefined);

    const moduleRef = await Test.createTestingModule({
      controllers: [TransactionKafkaController],
      providers: [
        {
          provide: TransactionService,
          useValue: {
            updateStatus: updateStatusMock,
          },
        },
      ],
    }).compile();

    controller = moduleRef.get(TransactionKafkaController);
  });

  it('delegates handleBalanceChanged to transactionService.updateStatus', async () => {
    const message = {
      transactionId: 'tx-1',
      status: BalanceChangedStatus.COMPLETED,
    };

    await controller.handleBalanceChanged(message);

    expect(updateStatusMock).toHaveBeenCalledWith(message);
  });
});
