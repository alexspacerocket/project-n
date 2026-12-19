import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  GetUsersByFiltersParam,
  GetUsersResponse,
  VerificationParams,
} from './account.types.js';

@Injectable()
export class InternalAccountService {
  constructor(
    private readonly config: ConfigService,
    private readonly httpService: HttpService,
  ) {}

  async verification(params: VerificationParams): Promise<boolean> {
    const url = `${this.config.getOrThrow<string>('ACCOUNT_URL')}/user/verification`;
    const res = await this.httpService.axiosRef.get<boolean>(url, { params });

    return res.data;
  }

  async GetUsersByFilter(
    params: GetUsersByFiltersParam,
  ): Promise<GetUsersResponse> {
    const url = `${this.config.getOrThrow<string>('ACCOUNT_URL')}/user`;
    const res = await this.httpService.axiosRef.get<GetUsersResponse>(url, {
      params,
    });

    return res.data;
  }
}
