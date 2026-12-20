import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ScopeGuard } from '../auth/guards/scope.guard';
import { Scope } from '../auth/decorators/scope.decorator';
import { AiService } from './ai.service';
import { PayloadDraftRequestDto } from './dto/payload-draft.dto';

/**
 * AI drafting endpoints. Drafts are returned to the caller only; nothing here
 * writes to the payload store. The existing POST /payloads remains the single
 * path that persists a payload after the user confirms it.
 */
@Controller('ai')
@UseGuards(JwtAuthGuard, ScopeGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  /**
   * HTTP POST /ai/payload-draft
   * Converts free text into a validated payload draft (not saved).
   */
  @Scope('desktop')
  @Post('payload-draft')
  @HttpCode(HttpStatus.OK)
  draftPayload(@Body() dto: PayloadDraftRequestDto) {
    return this.aiService.draftPayload(dto.text);
  }
}
