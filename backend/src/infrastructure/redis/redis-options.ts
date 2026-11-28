import type { ConfigService } from '@nestjs/config';
import type { RedisOptions } from 'ioredis';

/** Builds connection options from REDIS_URL (hosted, TLS) or REDIS_HOST/REDIS_PORT_BACKEND (local). */
export function redisOptions(config: ConfigService): RedisOptions {
  const url = config.get<string>('redis.url');
  if (url) {
    const u = new URL(url);
    return {
      host: u.hostname,
      port: Number(u.port || 6379),
      username: u.username ? decodeURIComponent(u.username) : undefined,
      password: u.password ? decodeURIComponent(u.password) : undefined,
      tls: u.protocol === 'rediss:' ? {} : undefined,
    };
  }
  return {
    host: config.getOrThrow<string>('redis.host'),
    port: config.getOrThrow<number>('redis.port'),
  };
}