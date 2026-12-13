import { Test, TestingModule } from '@nestjs/testing';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';

describe('AiController', () => {
  let controller: AiController;
  const draftPayload = jest.fn();

  beforeEach(async () => {
    draftPayload.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [{ provide: AiService, useValue: { draftPayload } }],
    }).compile();

    controller = module.get<AiController>(AiController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates the request text to the AI service', async () => {
    const draft = { name: 'Draft', type: 'text', content: 'x', device: 'AI Draft', totalTTL: 300 };
    draftPayload.mockResolvedValue(draft);

    await expect(
      controller.draftPayload({ text: 'some free text' }),
    ).resolves.toBe(draft);
    expect(draftPayload).toHaveBeenCalledWith('some free text');
  });
});
