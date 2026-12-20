import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ScopeGuard } from '../auth/guards/scope.guard';
import { Scope } from '../auth/decorators/scope.decorator';
import { ExchangeTokenDto } from './dto/exchange-token.dto';
import { PairingService } from './pairing.service';

@Controller('pairing')
export class PairingController {
  constructor(private readonly pairingService: PairingService) {}

  /** Desktop creates a pairing session; phone scans the resulting code. */
  @UseGuards(JwtAuthGuard, ScopeGuard)
  @Scope('desktop')
  @Post('sessions')
  @HttpCode(HttpStatus.CREATED)
  createSession() {
    return this.pairingService.createSession();
  }

  /** Desktop sees the LAN address the phone should visit. */
  @UseGuards(JwtAuthGuard, ScopeGuard)
  @Scope('desktop')
  @Get('info')
  getInfo() {
    return this.pairingService.getInfo();
  }

  /** Public: the phone checks a scanned code before exchanging it. */
  @Get('sessions/:code')
  getStatus(@Param('code') code: string) {
    return this.pairingService.getStatus(code);
  }

  /** Public: exchange a valid code for a 2 hour mobile token. */
  @Post('sessions/:code/token')
  @HttpCode(HttpStatus.OK)
  exchangeToken(
    @Param('code') code: string,
    @Body() _dto: ExchangeTokenDto,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ip: string,
    @Req() req: Request,
  ) {
    const remote = req.socket?.remoteAddress || ip;
    return this.pairingService.exchangeToken(code, { userAgent, ip: remote });
  }
}
