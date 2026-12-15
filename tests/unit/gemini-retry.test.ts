import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/lib/server/prisma', () => ({ prisma: {} }));
const { shouldTryNextModel } = await import('@/app/lib/server/gemini');

// Canlı Vercel günlüklerinde görülen gerçek Gemini hata metinleri
describe('Gemini yeniden deneme kararı', () => {
  it.each([
    '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}',
    '{"error":{"code":504,"message":"Deadline expired before operation could complete.","status":"DEADLINE_EXCEEDED"}}',
    '{"error":{"code":404,"message":"models/x is not found","status":"NOT_FOUND"}}',
    'This operation was aborted',
  ])('başka modelle dener: %s', (msg) => expect(shouldTryNextModel(msg)).toBe(true));

  it.each([
    '{"error":{"code":400,"message":"API key not valid. Please pass a valid API key.","status":"INVALID_ARGUMENT"}}',
    '{"error":{"code":429,"message":"Quota exceeded","status":"RESOURCE_EXHAUSTED"}}',
  ])('hemen durur: %s', (msg) => expect(shouldTryNextModel(msg)).toBe(false));
});
