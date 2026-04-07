import {randomUUID} from 'crypto';
import {Injectable, NestInterceptor, ExecutionContext, CallHandler} from '@nestjs/common';
import {Observable} from 'rxjs';
import {Request, Response} from 'express';

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const id = req.headers['x-request-id']
      ? String(req.headers['x-request-id'])
      : randomUUID();
    res.setHeader('x-request-id', id);
    return next.handle();
  }
}
