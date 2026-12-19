import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsByteLength, IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { normalizeEmail, trimString } from '../common/validation/transforms';
import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from './password.service';

function EmailField(): PropertyDecorator {
  return (target, key) => {
    ApiProperty({ example: 'student@university.edu', maxLength: 254 })(target, key);
    Transform(normalizeEmail)(target, key);
    IsEmail({}, { message: 'Invalid email address' })(target, key);
    MaxLength(254, { message: 'Email must be at most 254 characters.' })(target, key);
  };
}

/** New-password policy: at least 8 characters, at most 72 bytes (bcrypt's input limit). */
function NewPasswordField(): PropertyDecorator {
  return (target, key) => {
    ApiProperty({ minLength: PASSWORD_MIN_LENGTH, format: 'password' })(target, key);
    IsString({ message: 'Password must be text.' })(target, key);
    MinLength(PASSWORD_MIN_LENGTH, { message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` })(target, key);
    IsByteLength(0, PASSWORD_MAX_BYTES, { message: `Password must be at most ${PASSWORD_MAX_BYTES} bytes.` })(target, key);
  };
}

function PasswordField(): PropertyDecorator {
  return (target, key) => {
    ApiProperty({ format: 'password' })(target, key);
    IsString({ message: 'Password must be text.' })(target, key);
    IsNotEmpty({ message: 'Password is required.' })(target, key);
    MaxLength(1024, { message: 'Password is too long.' })(target, key);
  };
}

export class RegisterDto {
  @ApiProperty({ maxLength: 100, example: 'Ayesha Khan' })
  @Transform(trimString)
  @IsString({ message: 'Name must be text.' })
  @IsNotEmpty({ message: 'Name is required.' })
  @MaxLength(100, { message: 'Name must be at most 100 characters.' })
  name: string;

  @EmailField()
  email: string;

  @NewPasswordField()
  password: string;
}

export class LoginDto {
  @EmailField()
  email: string;

  @PasswordField()
  password: string;
}

/** Reactivation re-proves ownership with the same credentials as login. */
export class ReactivateDto extends LoginDto {}

export class DeactivateDto {
  @PasswordField()
  password: string;
}

export class PasswordResetRequestDto {
  @EmailField()
  email: string;
}

export class PasswordResetConfirmDto {
  @ApiProperty({ description: 'Token from the reset link' })
  @IsString({ message: 'Reset token is required.' })
  @IsNotEmpty({ message: 'Reset token is required.' })
  @MaxLength(256, { message: 'This reset link is invalid or has expired.' })
  token: string;

  @NewPasswordField()
  password: string;
}

export class MessageDto {
  @ApiProperty()
  message: string;
}
