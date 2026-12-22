import { describe, expect, it } from 'vitest';
import { hashPassword, validatePasswordStrength, verifyPassword } from '../src/utils/password';

describe('Argon2id Password Hashing & Policy', () => {
  it('hashes with argon2id and verifies matching and non-matching passwords', async () => {
    const plain = 'Sacred!Dharma#2026';
    const hash = await hashPassword(plain);

    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain(plain);
    expect(await verifyPassword(hash, plain)).toBe(true);
    expect(await verifyPassword(hash, 'Wrong!Password#2026')).toBe(false);
  });

  it('rejects weak passwords and accepts compliant passwords', () => {
    expect(validatePasswordStrength('admin').valid).toBe(false);
    expect(validatePasswordStrength('alllowercase12!').valid).toBe(false);
    expect(validatePasswordStrength('ALLUPPERCASE12!').valid).toBe(false);
    expect(validatePasswordStrength('NoNumbersHere!!').valid).toBe(false);
    expect(validatePasswordStrength('NoSymbols12345').valid).toBe(false);
    expect(validatePasswordStrength('Strong!Divine#2026').valid).toBe(true);
  });
});
