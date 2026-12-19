import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { compare, hash } from 'bcrypt';

/** bcrypt work factor. 12 rounds ≈ 0.2–0.3 s per hash on current hardware. */
export const BCRYPT_ROUNDS = 12;
/** bcrypt only uses the first 72 bytes of its input; longer passwords are rejected by validation. */
export const PASSWORD_MAX_BYTES = 72;
export const PASSWORD_MIN_LENGTH = 8;

@Injectable()
export class PasswordService {
  /** Real bcrypt hash of a random value, compared when no user exists so login timing stays uniform. */
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return hash(password, BCRYPT_ROUNDS);
  }

  /** Compares against `passwordHash`, or against a dummy hash when there is no user (timing-safe). */
  async verify(password: string, passwordHash: string | null | undefined): Promise<boolean> {
    if (passwordHash) return compare(password, passwordHash);
    this.dummyHash ??= hash(randomBytes(16).toString('hex'), BCRYPT_ROUNDS);
    await compare(password, await this.dummyHash);
    return false;
  }
}
