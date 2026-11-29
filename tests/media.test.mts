import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sniffVideo } from '../lib/storage';
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom'), Buffer.alloc(20)]);
const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(20)]);
test('vídeo é identificado pelo conteúdo, não pela extensão', () => {
  assert.equal(sniffVideo(mp4), 'video/mp4');
  assert.equal(sniffVideo(webm), 'video/webm');
  assert.equal(sniffVideo(Buffer.from('<html><script>alert(1)</script></html>')), null, 'HTML disfarçado de .mp4');
  assert.equal(sniffVideo(Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypheic'), Buffer.alloc(20)])), null, 'HEIC não é vídeo');
  assert.equal(sniffVideo(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0, 0])), null, 'PNG');
});
