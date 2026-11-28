export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  database: {
    url: process.env.DATABASE_URL as string,
  },
    redis: {
    url: process.env.REDIS_URL,
    host: process.env.REDIS_HOST as string,
    port: parseInt(process.env.REDIS_PORT_BACKEND ?? '6379', 10),
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET as string,
    refreshSecret: process.env.JWT_REFRESH_SECRET as string,
  },
  aiService: {
    url: process.env.AI_SERVICE_URL as string,
  },
});

export type AppConfig = ReturnType<typeof import('./configuration').default>;