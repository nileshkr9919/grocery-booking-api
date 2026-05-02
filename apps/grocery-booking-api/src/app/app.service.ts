import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class AppService {
  constructor() { }

  private getClient(service: string): ClientProxy {
    throw new HttpException('Service proxy not available', HttpStatus.SERVICE_UNAVAILABLE);
  }

  async forwardRequest<T>(
    service: string,
    pattern: string,
    data: unknown,
  ): Promise<T> {
    const client = this.getClient(service);
    try {
      const response = await firstValueFrom(client.send(pattern, data).pipe(timeout(5000)));
      return response;
    } catch (error) {
      const status = (error as any).status ?? HttpStatus.INTERNAL_SERVER_ERROR;
      const isClientError = status >= 400 && status < 500;
      throw new HttpException(
        isClientError ? (error as any).message : 'An unexpected error occurred',
        status,
      );
    }
  }

  async forwardEvent(
    service: string,
    pattern: string,
    data: unknown,
  ): Promise<void> {
    const client = this.getClient(service);
    try {
      client.emit(pattern, data);
    } catch (error) {
      const status = (error as any).status ?? HttpStatus.INTERNAL_SERVER_ERROR;
      const isClientError = status >= 400 && status < 500;
      throw new HttpException(
        isClientError ? (error as any).message : 'An unexpected error occurred',
        status,
      );
    }
  }
}
