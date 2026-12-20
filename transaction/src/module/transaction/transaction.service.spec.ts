import { Test } from '@nestjs/testing';
import { TransactionService } from './transaction.service.js';

describe('TransactionService', () => {
  it('should be defined', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [TransactionService],
    }).compile();

    const service = moduleRef.get(TransactionService);
    expect(service).toBeDefined();
  });
});
