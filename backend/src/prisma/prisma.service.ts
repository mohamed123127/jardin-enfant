import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      adapter: new PrismaPg(
        {
          connectionString: process.env.DATABASE_URL,
          max: Number(process.env.DB_POOL_MAX ?? 10),
          // Fail fast instead of hanging: a request waits at most 10 s for a free
          // connection, and Postgres stops any query after 15 s.
          connectionTimeoutMillis: 10_000,
          statement_timeout: 15_000,
          query_timeout: 20_000,
          // A transaction left open (a crash mid-request) gives its connection back.
          idle_in_transaction_session_timeout: 30_000,
          // Close idle connections before a proxy or the database silently drops them,
          // and send TCP keepalives so a dead connection is noticed.
          idleTimeoutMillis: 30_000,
          keepAlive: true,
        },
        {
          // An idle connection dropped by the database is removed from the pool;
          // without this listener the error would be unhandled.
          onPoolError: (err) => console.error('[db] idle connection error:', err.message),
        },
      ),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
