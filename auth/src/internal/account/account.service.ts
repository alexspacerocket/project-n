import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type ResiliencePolicy, ResilienceService } from '@nestjs/resilience';
import type {
  GetUsersByFiltersParam,
  GetUsersResponse,
  VerificationParams,
} from './account.types.js';

@Injectable()
export class InternalAccountService {
  private readonly accountPolicy: ResiliencePolicy;

  constructor(
    private readonly config: ConfigService,
    private readonly httpService: HttpService,
    resilience: ResilienceService,
  ) {
    this.accountPolicy = resilience.preset('account');
  }

  private internalHeaders() {
    return {
      'x-internal-api-key': this.config.getOrThrow<string>('INTERNAL_API_KEY'),
    };
  }

  async verification(params: VerificationParams): Promise<boolean> {
    const url = `${this.config.getOrThrow<string>('ACCOUNT_URL')}/user/verification`;
    const res = await this.accountPolicy.execute(
      ({ signal }) =>
        this.httpService.axiosRef.post<boolean>(url, params, {
          headers: this.internalHeaders(),
          signal,
        }),
      { source: 'InternalAccountService.verification' },
    );

    return res.data;
  }

  async GetUsersByFilter(
    params: GetUsersByFiltersParam,
  ): Promise<GetUsersResponse> {
    const url = `${this.config.getOrThrow<string>('ACCOUNT_URL')}/user`;
    const res = await this.accountPolicy.execute(
      ({ signal }) =>
        this.httpService.axiosRef.get<GetUsersResponse>(url, {
          params,
          headers: this.internalHeaders(),
          signal,
        }),
      { source: 'InternalAccountService.GetUsersByFilter' },
    );

    return res.data;
  }
}
