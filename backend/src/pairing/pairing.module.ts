import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PayloadsModule } from '../payloads/payloads.module';
import { PairingController } from './pairing.controller';
import { PairingGateway } from './pairing.gateway';
import { PairingService } from './pairing.service';

@Module({
  imports: [PrismaModule, AuthModule, PayloadsModule],
  controllers: [PairingController],
  providers: [PairingService, PairingGateway],
  exports: [PairingService],
})
export class PairingModule {}
