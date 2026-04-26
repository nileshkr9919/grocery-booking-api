import {Test, TestingModule} from '@nestjs/testing';
import {HttpException} from '@nestjs/common';
import {of, throwError} from 'rxjs';
import {AppService} from './app.service';
import {ClientStrategyFactory} from '@order-management-api/shared';

describe('AppService', () => {
  let service: AppService;

  const mockClient = {send: jest.fn(), emit: jest.fn()};
  const mockStrategy = {getClient: jest.fn().mockReturnValue(mockClient)};
  const mockClientStrategyFactory = {getStrategy: jest.fn().mockReturnValue(mockStrategy)};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppService,
        {provide: ClientStrategyFactory, useValue: mockClientStrategyFactory},
      ],
    }).compile();

    service = module.get<AppService>(AppService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    mockStrategy.getClient.mockReturnValue(mockClient);
    mockClientStrategyFactory.getStrategy.mockReturnValue(mockStrategy);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('forwardRequest', () => {
    it('should return response from the named service', async () => {
      mockClient.send.mockReturnValue(of({id: '1'}));

      const result = await service.forwardRequest('auth', 'AUTH_LOGIN', {});

      expect(mockClientStrategyFactory.getStrategy).toHaveBeenCalledWith('auth');
      expect(mockClient.send).toHaveBeenCalledWith('AUTH_LOGIN', {});
      expect(result).toEqual({id: '1'});
    });

    it('should throw HttpException when service not found', async () => {
      mockClientStrategyFactory.getStrategy.mockImplementation(() => {
        throw new Error('not found');
      });

      await expect(service.forwardRequest('unknown', 'PATTERN', {})).rejects.toThrow(
        HttpException,
      );
    });

    it('should throw HttpException when client.send errors', async () => {
      mockClient.send.mockReturnValue(throwError(() => ({message: 'downstream error', status: 502})));

      await expect(service.forwardRequest('auth', 'PATTERN', {})).rejects.toThrow(
        HttpException,
      );
    });
  });

  describe('forwardEvent', () => {
    it('should emit event to the named service', async () => {
      mockClient.emit.mockReturnValue(undefined);

      await service.forwardEvent('order', 'ORDER_PROCESS', {orderId: '1'});

      expect(mockClient.emit).toHaveBeenCalledWith('ORDER_PROCESS', {orderId: '1'});
    });
  });
});
