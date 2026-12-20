import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { PairingModule } from './pairing/pairing.module';
import { PayloadsModule } from './payloads/payloads.module';

@Module({
  imports: [
    // Base rate-limit config; login overrides it explicitly via @Throttle().
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60000, limit: 5 }],
    }),
    AuthModule,
    AiModule,
    PayloadsModule,
    PairingModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
