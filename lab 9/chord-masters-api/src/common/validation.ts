import { BadRequestException } from '@nestjs/common';

/**
 * Plain helper functions used by services to validate request bodies.
 * (No pipes / DTO decorators involved.)
 */
export function requireObject(body: unknown): Record<string, any> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Request body is required');
  }
  return body as Record<string, any>;
}

export function requireString(value: unknown, field: string, min = 1, max = 500): string {
  if (typeof value !== 'string' || value.trim().length < min) {
    throw new BadRequestException(`${field} is required` + (min > 1 ? ` (min ${min} characters)` : ''));
  }
  const v = value.trim();
  if (v.length > max) throw new BadRequestException(`${field} must be at most ${max} characters`);
  return v;
}

export function optionalString(value: unknown, field: string, max = 500): string | null {
  if (value === undefined || value === null || value === '') return null;
  return requireString(value, field, 1, max);
}

export function requireEmail(value: unknown): string {
  const v = requireString(value, 'email', 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new BadRequestException('email is invalid');
  return v;
}

export function requireNumber(value: unknown, field: string, min = 0): number {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min) {
    throw new BadRequestException(`${field} must be a number >= ${min}`);
  }
  return n;
}

export function requireInt(value: unknown, field: string, min = 0, max = 1_000_000): number {
  const n = requireNumber(value, field, min);
  if (!Number.isInteger(n) || n > max) {
    throw new BadRequestException(`${field} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function requireOneOf<T extends string>(value: unknown, field: string, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new BadRequestException(`${field} must be one of: ${allowed.join(', ')}`);
  }
  return value as T;
}

export function parseId(value: string, field = 'id'): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new BadRequestException(`${field} must be a positive integer`);
  return n;
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
