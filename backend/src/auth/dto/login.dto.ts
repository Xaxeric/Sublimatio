import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export type ClientScope = 'desktop' | 'mobile';

export class LoginDto {
  // Login uses IsNotEmpty (not MinLength) so a wrong password returns 401,
  // matching the "invalid credentials" contract rather than a validation 400.
  @IsEmail({}, { message: 'Email tidak valid' })
  email: string;

  @IsString({ message: 'Kata sandi harus berupa teks' })
  @IsNotEmpty({ message: 'Kata sandi tidak boleh kosong' })
  password: string;

  // Which side of the pairing this session is: desktop (dashboard) or the
  // mobile client. Omitted means desktop for existing clients.
  @IsOptional()
  @IsIn(['desktop', 'mobile'], {
    message: 'clientType harus bernilai desktop atau mobile',
  })
  clientType?: ClientScope;
}
