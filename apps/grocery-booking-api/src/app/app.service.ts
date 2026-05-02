import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class AppService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  private getServiceUrl(service: string): string {
    return this.configService.get<string>(`services.${service}`) ?? '';
  }

  async forwardRequest<T>(
    service: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    data?: unknown,
    headers?: Record<string, string>,
  ): Promise<T> {
    const baseUrl = this.getServiceUrl(service);
    if (!baseUrl) {
      throw new HttpException(
        `Service ${service} URL not configured`,
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    try {
      const response = await firstValueFrom(
        this.httpService
          .request<T>({
            method,
            url: `${baseUrl}${path}`,
            data,
            headers: headers || {},
            timeout: 10000,
          })
          .pipe(timeout(15000)),
      );
      return response.data;
    } catch (error: any) {
      if (error.response) {
        throw new HttpException(
          error.response.data?.message ?? 'Service error',
          error.response.status,
        );
      }
      throw new HttpException(
        'Service unavailable',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}
