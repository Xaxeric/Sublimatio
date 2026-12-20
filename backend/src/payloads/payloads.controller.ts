import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ScopeGuard } from '../auth/guards/scope.guard';
import { Scope } from '../auth/decorators/scope.decorator';
import { CreatePayloadDto } from './dto/create-payload.dto';
import { UpdatePayloadDto } from './dto/update-payload.dto';
import { PayloadsService } from './payloads.service';

/**
 * PayloadsController mengelola endpoint RESTful API untuk resource Payload.
 * Desktop may read, mobile may send; no scope may modify or delete.
 */
@Controller('payloads')
@UseGuards(JwtAuthGuard, ScopeGuard)
export class PayloadsController {
  constructor(private readonly payloadsService: PayloadsService) {}

  /**
   * HTTP POST /payloads
   * Mobile-only: transmit a new payload into the buffer.
   */
  @Scope('mobile')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createPayloadDto: CreatePayloadDto) {
    return this.payloadsService.create(createPayloadDto);
  }

  /**
   * HTTP GET /payloads
   * Desktop-only: read every payload held in the buffer.
   */
  @Scope('desktop')
  @Get()
  findAll() {
    return this.payloadsService.findAll();
  }

  /**
   * HTTP GET /payloads/:id
   * Desktop-only detail lookup.
   */
  @Scope('desktop')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.payloadsService.findOne(id);
  }

  /**
   * HTTP PATCH /payloads/:id
   * Forbidden for every scope: payloads are immutable once sent.
   */
  @Scope('none')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updatePayloadDto: UpdatePayloadDto,
  ) {
    return this.payloadsService.update(id, updatePayloadDto);
  }

  /**
   * HTTP DELETE /payloads/:id
   * Forbidden for every scope: payloads expire only by TTL.
   */
  @Scope('none')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.payloadsService.remove(id);
  }

  /**
   * HTTP GET /payloads/stats/count?type=image
   * Desktop-only: count payloads, optionally filtered by type.
   * Two-segment path avoids collision with the ':id' route above.
   */
  @Scope('desktop')
  @Get('stats/count')
  count(@Query('type') type?: 'image' | 'text') {
    return this.payloadsService.countByType(type);
  }
}
