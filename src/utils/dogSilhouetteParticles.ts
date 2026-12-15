export interface DogParticleSample {
  positions: Float32Array;
  seeds: Float32Array;
  sizes: Float32Array;
  edges: Float32Array;
  count: number;
}

function drawDogSilhouette(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#ffffff';

  // Curved wagging tail sweeping left-up from rump
  ctx.beginPath();
  ctx.moveTo(88, 192);
  ctx.bezierCurveTo(60, 184, 40, 152, 46, 120);
  ctx.bezierCurveTo(49, 107, 62, 108, 63, 121);
  ctx.bezierCurveTo(60, 146, 74, 168, 96, 176);
  ctx.closePath();
  ctx.fill();

  // Seated torso & chest curve
  ctx.beginPath();
  ctx.moveTo(88, 214);
  ctx.bezierCurveTo(78, 174, 92, 134, 124, 110);
  ctx.bezierCurveTo(140, 100, 158, 108, 162, 132);
  ctx.bezierCurveTo(166, 162, 160, 196, 146, 214);
  ctx.closePath();
  ctx.fill();

  // Seated hind thigh & tucked hind paw
  ctx.beginPath();
  ctx.moveTo(84, 184);
  ctx.bezierCurveTo(76, 206, 86, 222, 114, 222);
  ctx.bezierCurveTo(132, 222, 136, 212, 124, 206);
  ctx.bezierCurveTo(116, 202, 116, 174, 100, 164);
  ctx.closePath();
  ctx.fill();

  // Two upright front legs and cute paws
  ctx.beginPath();
  ctx.moveTo(134, 144);
  ctx.lineTo(148, 212);
  ctx.bezierCurveTo(150, 222, 168, 224, 174, 216);
  ctx.bezierCurveTo(176, 210, 164, 206, 160, 202);
  ctx.lineTo(156, 136);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(148, 138);
  ctx.lineTo(164, 210);
  ctx.bezierCurveTo(166, 220, 184, 222, 189, 214);
  ctx.bezierCurveTo(191, 208, 180, 204, 175, 200);
  ctx.lineTo(164, 130);
  ctx.closePath();
  ctx.fill();

  // Neck & head
  ctx.beginPath();
  ctx.arc(150, 86, 33, 0, Math.PI * 2);
  ctx.fill();

  // Back perky dog ear
  ctx.beginPath();
  ctx.moveTo(126, 70);
  ctx.bezierCurveTo(114, 44, 116, 24, 126, 24);
  ctx.bezierCurveTo(136, 24, 142, 46, 144, 64);
  ctx.closePath();
  ctx.fill();

  // Front perky dog ear
  ctx.beginPath();
  ctx.moveTo(146, 62);
  ctx.bezierCurveTo(144, 38, 150, 22, 159, 25);
  ctx.bezierCurveTo(167, 28, 167, 50, 163, 66);
  ctx.closePath();
  ctx.fill();

  // Cute projecting snout / muzzle + nose bump
  ctx.beginPath();
  ctx.moveTo(166, 70);
  ctx.bezierCurveTo(186, 74, 208, 76, 208, 90);
  ctx.bezierCurveTo(208, 102, 190, 106, 164, 102);
  ctx.closePath();
  ctx.fill();

  // Cheek fluff & neck bridge
  ctx.beginPath();
  ctx.moveTo(126, 98);
  ctx.bezierCurveTo(124, 116, 140, 128, 158, 126);
  ctx.bezierCurveTo(166, 122, 168, 104, 160, 96);
  ctx.closePath();
  ctx.fill();

  // Punch negative-space eye & nose dot so facial silhouette is unmistakable
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(166, 77, 4.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(204, 83, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Pure sampler converting an RGBA or alpha mask pixel array into 3D particle attributes.
 */
export function samplePointsFromAlphaMask(
  rgbaOrAlpha: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  stride: 1 | 4,
  targetCount: number,
): DogParticleSample {
  const positions = new Float32Array(targetCount * 3);
  const seeds = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const edges = new Float32Array(targetCount);

  const edgePixels: Array<{ x: number; y: number }> = [];
  const interiorPixels: Array<{ x: number; y: number }> = [];

  const getAlpha = (px: number, py: number) =>
    stride === 4 ? rgbaOrAlpha[(py * width + px) * 4 + 3] : rgbaOrAlpha[py * width + px];

  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      if (getAlpha(x, y) < 128) continue;

      const isEdge =
        getAlpha(x - 2, y) < 128 ||
        getAlpha(x + 2, y) < 128 ||
        getAlpha(x, y - 2) < 128 ||
        getAlpha(x, y + 2) < 128;

      if (isEdge) {
        edgePixels.push({ x, y });
      } else {
        interiorPixels.push({ x, y });
      }
    }
  }

  if (edgePixels.length === 0 && interiorPixels.length === 0) {
    return { positions, seeds, sizes, edges, count: 0 };
  }

  const edgeQuota = Math.floor(targetCount * 0.46);
  const cx = width * 0.49;
  const cy = height * 0.485;
  const scaleDiv = Math.max(1, height * 0.328);

  for (let i = 0; i < targetCount; i++) {
    const useEdge = i < edgeQuota && edgePixels.length > 0;
    const pool = useEdge ? edgePixels : interiorPixels.length > 0 ? interiorPixels : edgePixels;
    const r1 = deterministicRand(i + 1.13);
    const r2 = deterministicRand(i + 7.71);
    const r3 = deterministicRand(i + 19.37);
    const r4 = deterministicRand(i + 41.91);

    const picked = pool[Math.floor(r1 * pool.length) % pool.length];
    const jitterX = (r2 - 0.5) * (useEdge ? 0.65 : 1.1);
    const jitterY = (r3 - 0.5) * (useEdge ? 0.65 : 1.1);

    positions[i * 3] = (picked.x + jitterX - cx) / scaleDiv;
    positions[i * 3 + 1] = -((picked.y + jitterY - cy) / scaleDiv);
    positions[i * 3 + 2] = (r4 - 0.5) * (useEdge ? 0.16 : 0.34);

    seeds[i * 3] = r2;
    seeds[i * 3 + 1] = useEdge && r3 < 0.78 ? r3 * 0.7 : r3;
    seeds[i * 3 + 2] = r4;

    sizes[i] = useEdge ? 1.15 + r4 * 0.85 : 0.75 + r4 * 0.95;
    edges[i] = useEdge ? 1.0 : 0.35;
  }

  return { positions, seeds, sizes, edges, count: targetCount };
}

/**
 * Procedurally renders a cute dog silhouette onto an offscreen canvas and
 * samples thousands of particle coordinates with edge weighting — zero external images.
 */
export function sampleDogSilhouetteParticles(targetCount: number): DogParticleSample {
  if (typeof document === 'undefined') {
    return {
      positions: new Float32Array(targetCount * 3),
      seeds: new Float32Array(targetCount * 3),
      sizes: new Float32Array(targetCount),
      edges: new Float32Array(targetCount),
      count: 0,
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      positions: new Float32Array(targetCount * 3),
      seeds: new Float32Array(targetCount * 3),
      sizes: new Float32Array(targetCount),
      edges: new Float32Array(targetCount),
      count: 0,
    };
  }

  drawDogSilhouette(ctx);
  const imgData = ctx.getImageData(0, 0, 256, 256).data;
  return samplePointsFromAlphaMask(imgData, 256, 256, 4, targetCount);
}
