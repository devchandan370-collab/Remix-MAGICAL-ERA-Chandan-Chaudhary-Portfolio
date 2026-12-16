import test from 'node:test';
import assert from 'node:assert/strict';
import {
  nextSlideIndex,
  filterByCategory,
  computeScrollProgress,
  shouldAutostartIntro,
  sanitizeSingleLine,
  safeExternalUrl,
  formatEditorialIndex,
  validateContactInquiry,
} from './portfolioLogic';
import {
  ABOUT_INTRODUCTION,
  FEATURED_EXTERNAL_WEBSITES,
  INSPIRING_QUOTES,
  OWNER_PROFILE,
  VISION_STATEMENTS,
} from '../data/portfolioData';
import { samplePointsFromAlphaMask } from './dogSilhouetteParticles';

test('nextSlideIndex wraps forward and backward cleanly', () => {
  assert.equal(nextSlideIndex(0, 5, 1), 1);
  assert.equal(nextSlideIndex(4, 5, 1), 0);
  assert.equal(nextSlideIndex(0, 5, -1), 4);
  assert.equal(nextSlideIndex(2, 5, -2), 0);
  assert.equal(nextSlideIndex(0, 0, 1), 0);
});

test('filterByCategory returns all items or exact category match', () => {
  const items = [
    { id: '1', category: 'ai-saas' },
    { id: '2', category: '3d-creative' },
    { id: '3', category: 'ai-saas' },
  ];
  assert.equal(filterByCategory(items, 'all').length, 3);
  assert.equal(filterByCategory(items, 'ai-saas').length, 2);
  assert.equal(filterByCategory(items, 'brand-fintech').length, 0);
});

test('computeScrollProgress clamps between 0 and 1', () => {
  assert.equal(computeScrollProgress(-50, 1000), 0);
  assert.equal(computeScrollProgress(500, 1000), 0.5);
  assert.equal(computeScrollProgress(2000, 1000), 1);
  assert.equal(computeScrollProgress(100, 0), 0);
});

test('shouldAutostartIntro detects autostart=1 query parameter', () => {
  assert.equal(shouldAutostartIntro('?autostart=1'), true);
  assert.equal(shouldAutostartIntro('autostart=1&view=hero'), true);
  assert.equal(shouldAutostartIntro('?autostart=0'), false);
  assert.equal(shouldAutostartIntro(''), false);
});

test('formatEditorialIndex pads numbers cleanly', () => {
  assert.equal(formatEditorialIndex(0), '01');
  assert.equal(formatEditorialIndex(2, 6), '03 — 06');
  assert.equal(formatEditorialIndex(9, 12), '10 — 12');
});

test('validateContactInquiry rejects empty inputs and accepts valid submissions', () => {
  const invalid = validateContactInquiry({
    name: ' ',
    contact: '123',
    topic: 'Web Development',
    message: 'Hi',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.contact);
  assert.ok(invalid.errors.message);

  const valid = validateContactInquiry({
    name: 'Aarav Mehta',
    contact: 'aarav@example.com',
    topic: 'Web Development',
    message: 'Looking to collaborate on a responsive product landing site.',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('OWNER_PROFILE preserves user statements and single final personal portrait', () => {
  assert.equal(OWNER_PROFILE.brandName, 'MAGICAL ERA');
  assert.equal(OWNER_PROFILE.location, 'INDIA');
  assert.equal(OWNER_PROFILE.heroHeadline, 'YOU IMAGINE IT WE BUILD IT');
  assert.equal(OWNER_PROFILE.heroHeadline.includes('.'), false);
  assert.ok(ABOUT_INTRODUCTION.includes('Chandan Chaudhary'));
  assert.equal(INSPIRING_QUOTES.length, 3);
  assert.equal(VISION_STATEMENTS.length, 6);
  assert.ok(OWNER_PROFILE.finalPersonalPortrait.length > 0);
  assert.equal(OWNER_PROFILE.githubUrl, 'https://github.com/devchandan370-collab?tab=repositories');
  assert.equal(FEATURED_EXTERNAL_WEBSITES.length, 3);
  assert.equal(FEATURED_EXTERNAL_WEBSITES[0].href, 'https://magical-era-company.ai.studio');
  assert.equal(FEATURED_EXTERNAL_WEBSITES[1].href, 'https://kori-six-flavour-universes.ai.studio');
  assert.equal(
    FEATURED_EXTERNAL_WEBSITES[2].href,
    'https://ai.studio/apps/ac72b636-ca06-491c-9b4d-33e07a5cbc45',
  );
});

test('sanitizeSingleLine strips newlines and caps length', () => {
  assert.equal(sanitizeSingleLine('Alice\r\nBcc: evil@test.com', 50), 'Alice Bcc: evil@test.com');
  assert.equal(sanitizeSingleLine('   hello   ', 4), 'hell');
});

test('samplePointsFromAlphaMask produces valid 3D particle buffers with edge points', () => {
  const w = 32;
  const h = 32;
  const mask = new Uint8Array(w * h);
  for (let y = 8; y < 24; y++) {
    for (let x = 8; x < 24; x++) {
      mask[y * w + x] = 255;
    }
  }
  const sample = samplePointsFromAlphaMask(mask, w, h, 1, 200);
  assert.equal(sample.count, 200);
  assert.equal(sample.positions.length, 600);
  assert.equal(sample.seeds.length, 600);
  assert.equal(sample.sizes.length, 200);
  assert.equal(sample.edges.length, 200);
  assert.ok(sample.edges[0] > 0.9);
});

test('safeExternalUrl blocks dangerous schemes and permits https and tel links', () => {
  assert.equal(safeExternalUrl('https://github.com/devchandan370-collab?tab=repositories'), 'https://github.com/devchandan370-collab?tab=repositories');
  assert.equal(safeExternalUrl('tel:+919398311749'), 'tel:+919398311749');
  assert.equal(safeExternalUrl('javascript:alert(1)'), '#');
  assert.equal(safeExternalUrl('data:text/html,<script>alert(1)</script>'), '#');
});
