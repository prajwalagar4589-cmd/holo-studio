import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalApiUrl, LOCAL_API_BASE, localApiUrl } from '../src/localApi.mjs';

test('development defaults to the same-origin Vite API proxy', () => {
  assert.equal(LOCAL_API_BASE, '/api');
  assert.equal(localApiUrl('/draft'), '/api/draft');
  assert.equal(localApiUrl('property/draft'), '/api/property/draft');
});

test('normalizes configured local companion URLs without changing the origin', () => {
  assert.equal(createLocalApiUrl('http://127.0.0.1:8000/', '/draft'), 'http://127.0.0.1:8000/draft');
  assert.equal(createLocalApiUrl('https://localhost:9443', 'property/draft'), 'https://localhost:9443/property/draft');
});

test('rejects empty API configuration and paths', () => {
  assert.throws(() => createLocalApiUrl('', '/draft'), /base/);
  assert.throws(() => createLocalApiUrl('/api', ''), /path/);
});
