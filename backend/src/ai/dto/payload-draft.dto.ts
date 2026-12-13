import { IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Request body for POST /ai/payload-draft. The global ValidationPipe rejects
 * extra fields, so the model never sees anything but free text.
 */
export class PayloadDraftRequestDto {
  @IsString({ message: 'Teks deskripsi harus berupa string' })
  @MinLength(3, { message: 'Teks deskripsi minimal 3 karakter' })
  @MaxLength(2000, { message: 'Teks deskripsi maksimal 2000 karakter' })
  text: string;
}
