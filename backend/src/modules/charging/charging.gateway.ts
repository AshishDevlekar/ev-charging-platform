import { Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import { PaymentsService } from '../payments/payments.service';
import { ChargingSession } from './entities/charging-session.entity';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@WebSocketGateway({
  namespace: '/charging',
  cors: { origin: (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((o) => o.trim()) },
})
export class ChargingGateway implements OnGatewayConnection, OnModuleInit {
  private readonly logger = new Logger(ChargingGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(ChargingSession) private readonly sessions: Repository<ChargingSession>,
    private readonly payments: PaymentsService,
  ) {}

  onModuleInit() {
    this.payments.onUpdate((p) =>
      this.publish(p.sessionId, 'payment', {
        paymentId: p.id,
        status: p.status,
        amountPaise: p.amountPaise,
      }),
    );
  }

  // Authenticate once, at connection time. No valid token, no connection.
  async handleConnection(client: Socket) {
    const token = client.handshake.auth?.token as string | undefined;
    try {
      if (!token) throw new Error('missing token');
      client.data.user = await this.jwt.verifyAsync(token, {
        secret: this.config.getOrThrow<string>('jwt.accessSecret'),
      });
    } catch {
      client.emit('auth_error', { message: 'Invalid or missing token' });
      client.disconnect(true);
    }
  }

  // Client asks to watch a session. We check that the session belongs to them.
  @SubscribeMessage('subscribe')
  async subscribe(@ConnectedSocket() client: Socket, @MessageBody() body: { sessionId?: string }) {
    const userId = client.data.user?.sub;
    if (!userId || !body?.sessionId || !UUID_RE.test(body.sessionId)) {
      return { ok: false, error: 'Invalid request' };
    }
    const session = await this.sessions.findOne({ where: { id: body.sessionId, userId } });
    if (!session) return { ok: false, error: 'Session not found' }; // same answer for "not yours"

    await client.join(`session:${session.id}`);
    this.logger.log(`user ${userId} subscribed to session ${session.id}`);
    return { ok: true, status: session.status, energyKwh: session.energyKwh, costPaise: session.costPaise };
  }

  publish(sessionId: string, event: string, payload: unknown) {
    this.server?.to(`session:${sessionId}`).emit(event, payload);
  }
}