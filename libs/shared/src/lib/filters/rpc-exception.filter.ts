import {Catch, ArgumentsHost, HttpStatus} from '@nestjs/common';
import {BaseRpcExceptionFilter, RpcException} from '@nestjs/microservices';
import {throwError} from 'rxjs';

@Catch()
export class RpcExceptionFilter extends BaseRpcExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';

    if (exception instanceof RpcException) {
      const error = exception.getError();
      if (typeof error === 'object' && error !== null) {
        status = (error as any).status ?? HttpStatus.INTERNAL_SERVER_ERROR;
        message = (error as any).message ?? message;
      }
    } else if (exception instanceof Error) {
      if ((exception as any).status) {
        status = (exception as any).status;
      }
      message = exception.message;
    }

    return throwError(() => new RpcException({status, message}));
  }
}
