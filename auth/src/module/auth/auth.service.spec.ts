import { Test } from '@nestjs/testing';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  it('should be defined', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [AuthService],
    }).compile();

    const service = moduleRef.get(AuthService);
    expect(service).toBeDefined();
  });
});
