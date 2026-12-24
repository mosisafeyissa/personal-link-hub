import { describe, expect, it } from 'vitest';
import { validateDirection, validateHidden, validateId, validateLinkInput } from '../src/services/linkValidation';

describe('link validation', () => {
  it('trims labels and URLs and accepts HTTP and HTTPS', () => {
    expect(validateLinkInput({ label: ' GitHub ', url: ' https://example.com ' }))
      .toEqual({ label: 'GitHub', url: 'https://example.com' });
    expect(validateLinkInput({ label: 'Site', url: 'http://example.com' }).url).toBe('http://example.com');
  });

  it.each(['', ' ', 'a'.repeat(61)])('rejects invalid label %s', (label) => {
    expect(() => validateLinkInput({ label, url: 'https://example.com' })).toThrow();
  });

  it('rejects null bytes in labels', () => {
    expect(() => validateLinkInput({ label: 'a' + String.fromCharCode(0), url: 'https://example.com' }))
      .toThrow('null characters');
  });

  it.each(['javascript:alert(1)', 'ftp://example.com', '/relative', 'https://', 'https:example.com'])(
    'rejects invalid URL %s', (url) => {
      expect(() => validateLinkInput({ label: 'Site', url })).toThrow();
    }
  );

  it('validates move, visibility and IDs', () => {
    expect(validateDirection({ direction: 'up' })).toBe('up');
    expect(validateHidden({ hidden: false })).toBe(false);
    expect(() => validateDirection({ direction: 'left' })).toThrow();
    expect(() => validateHidden({ hidden: 'false' })).toThrow();
    expect(() => validateId('invalid')).toThrow();
  });
});
