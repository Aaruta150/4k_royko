import argon2 from 'argon2';
import bcrypt from 'bcryptjs';

export function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function comparePassword(password, hash) {
  if (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$')) {
    return bcrypt.compare(password, hash);
  }
  return argon2.verify(hash, password);
}

export function isLegacyPasswordHash(hash) {
  return hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$');
}
