export interface CacheOptions {
  ttl?: number;
  namespace?: string;
}

export interface ICacheService {
  get<T>(key: string, options?: CacheOptions): Promise<T | null>;
  set<T>(key: string, value: T, options?: CacheOptions): Promise<void>;
  delete(key: string, options?: CacheOptions): Promise<boolean>;
  exists(key: string, options?: CacheOptions): Promise<boolean>;
  getTTL(key: string, options?: CacheOptions): Promise<number>;
  setTTL(key: string, ttl: number, options?: CacheOptions): Promise<boolean>;
  clear(namespace?: string): Promise<void>;
}
