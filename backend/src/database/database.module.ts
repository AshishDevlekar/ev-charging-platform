import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.getOrThrow<string>('database.url'),
        autoLoadEntities: true,
        synchronize: false, // schema changes only via migrations
        logging:
          config.get('nodeEnv') === 'development'
            ? ['error', 'warn', 'migration']
            : ['error'],
      }),
    }),
  ],
})
export class DatabaseModule {}