/**
 * Test setup file for Vitest
 * Configures testing environment with jsdom and testing-library matchers
 */

import { vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom/vitest';

// Mock fetch for server storage
const mockProgressData: Record<string, any> = {};

const fetchMock = vi.fn((url: string, options?: RequestInit) => {
  if (url === '/api/progress') {
    if (options?.method === 'POST') {
      // Safely parse the body
      if (typeof options.body !== 'string') {
        return Promise.reject(new Error('Invalid request body'));
      }
      const data = JSON.parse(options.body);
      Object.assign(mockProgressData, data);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true, message: 'Progress saved successfully' }),
      } as Response);
    } else {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockProgressData),
      } as Response);
    }
  }
  return Promise.reject(new Error(`Unexpected fetch to ${url}`));
});

global.fetch = fetchMock as any;

// Reset mocks between tests
beforeEach(() => {
  vi.clearAllMocks();
  // Clear mock progress data
  Object.keys(mockProgressData).forEach(key => delete mockProgressData[key]);
});
