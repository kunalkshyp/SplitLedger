import * as Crypto from 'expo-crypto';

export function generateId(): string {
  if (typeof Crypto.randomUUID === 'function') {
    return Crypto.randomUUID();
  }
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  throw new Error('No secure UUID generator available');
}
