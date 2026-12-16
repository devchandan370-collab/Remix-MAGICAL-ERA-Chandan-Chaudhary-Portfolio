import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight } from 'lucide-react';
import { OWNER_PROFILE } from '../data/portfolioData';
import { sampleDogSilhouetteParticles } from '../utils/dogSilhouetteParticles';

interface BlackHoleHeroProps {
  scrollProgress: number;
}

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

interface ShootingStarInstance {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  startX: number;
  startY: number;
  startZ: number;
  dirX: number;
  dirY: number;
  speed: number;
  cycleLen: number;
  phaseOffset: number;
}

export const BlackHoleHero: React.FC<BlackHoleHeroProps> = ({ scrollProgress }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef(scrollProgress);
  const pointerRef = useRef({ x: 0, y: 0 });
  const visibleRef = useRef(true);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    scrollRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    const container = canvasMountRef.current;
    const section = sectionRef.current;
    if (!container || !section) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 1440;
    const height = container.clientHeight || 900;
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.setClearColor(0x02040d, 1);

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02040d);
    scene.fog = new THREE.FogExp2(0x02040d, 0.032);

    const isDesktopLayout = width >= 900;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 0.15, isDesktopLayout ? 7.8 : 9.6);
    camera.lookAt(0, 0.15, 0);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    // Shared layout anchors (dog upper-left clear above headline, Gargantua black hole on right)
    const dogAnchor = new THREE.Vector3(
      isDesktopLayout ? -2.35 : -0.95,
      isDesktopLayout ? 1.05 : 1.38,
      0.1,
    );
    const holeAnchor = new THREE.Vector3(
      isDesktopLayout ? 2.15 : 1.02,
      isDesktopLayout ? 0.32 : 1.25,
      -0.1,
    );

    // =========================================================================
    // 1. Deep Black-Blue Starfield (Additive Point Glow Shader + Fog Depth)
    // =========================================================================
    const starCount = 1800;
    const starPositions = new Float32Array(starCount * 3);
    const starSeeds = new Float32Array(starCount * 2);
    const starSizes = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
      const rx = detRand(i + 0.17) - 0.5;
      const ry = detRand(i + 2.31) - 0.5;
      const rz = detRand(i + 5.79);
      starPositions[i * 3] = rx * 30;
      starPositions[i * 3 + 1] = ry * 20;
      starPositions[i * 3 + 2] = -2.2 - rz * 22;
      starSeeds[i * 2] = detRand(i + 11.4);
      starSeeds[i * 2 + 1] = detRand(i + 23.8);
      starSizes[i] = 0.7 + detRand(i + 37.1) * 2.1;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeeds, 2));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    geometries.push(starGeo);

    const starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uMouse: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: `
        attribute vec2 aSeed;
        attribute float aSize;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform vec2 uMouse;
        varying float vTwinkle;
        varying float vTint;
        varying float vDepthFade;

        void main() {
          vec3 pos = position;
          float depthFactor = clamp((-pos.z) / 24.0, 0.1, 1.0);
          pos.xy += uMouse * (0.45 * (1.0 - depthFactor * 0.7));

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = aSize * uPixelRatio * (18.0 / max(2.0, -mvPosition.z));

          vTwinkle = 0.55 + 0.45 * sin(uTime * (1.2 + aSeed.x * 2.4) + aSeed.y * 40.0);
          vTint = aSeed.y;
          vDepthFade = exp(-0.032 * max(0.0, -mvPosition.z));
        }
      `,
      fragmentShader: `
        varying float vTwinkle;
        varying float vTint;
        varying float vDepthFade;

        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float halo = pow(smoothstep(0.5, 0.0, d), 2.4);
          float core = smoothstep(0.18, 0.0, d);
          vec3 coldStar = vec3(0.76, 0.86, 1.0);
          vec3 pureStar = vec3(1.0, 1.0, 1.0);
          vec3 color = mix(coldStar, pureStar, smoothstep(0.25, 0.85, vTint));
          float alpha = (halo * 0.7 + core * 0.9) * vTwinkle * vDepthFade;
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materials.push(starMat);

    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    // =========================================================================
    // 2. Shooting Stars Pool (Diagonal Glowing Comet Trails)
    // =========================================================================
    const shootingStars: ShootingStarInstance[] = [];
    const shootGeo = new THREE.PlaneGeometry(1.8, 0.026);
    geometries.push(shootGeo);

    for (let i = 0; i < 6; i++) {
      const shootMat = new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float head = smoothstep(0.0, 0.94, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
            float coreY = exp(-pow((vUv.y - 0.5) * 4.5, 2.0));
            float tail = pow(vUv.x, 3.0);
            float alpha = tail * head * coreY * uOpacity;
            vec3 col = mix(vec3(0.72, 0.85, 1.0), vec3(1.0), tail);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      materials.push(shootMat);

      const mesh = new THREE.Mesh(shootGeo, shootMat);
      const angle = -0.45 - detRand(i + 4.1) * 0.45;
      mesh.rotation.z = angle;
      scene.add(mesh);

      shootingStars.push({
        mesh,
        material: shootMat,
        startX: -7 + detRand(i + 1.2) * 11,
        startY: 2.2 + detRand(i + 3.5) * 2.8,
        startZ: -3.5 - detRand(i + 6.7) * 5,
        dirX: Math.cos(angle),
        dirY: Math.sin(angle),
        speed: 8.5 + detRand(i + 8.3) * 4.5,
        cycleLen: 5.5 + detRand(i + 9.9) * 5.0,
        phaseOffset: i * 1.45,
      });
    }

    // =========================================================================
    // 3. Interstellar Gargantua Black Hole (Right Side)
    // =========================================================================
    const holeGroup = new THREE.Group();
    holeGroup.position.copy(holeAnchor);
    if (!isDesktopLayout) {
      holeGroup.scale.setScalar(0.62);
    }
    scene.add(holeGroup);

    // 3a. Gravitational Lens Glow Corona Plane
    const lensGlowGeo = new THREE.PlaneGeometry(7.6, 7.6);
    geometries.push(lensGlowGeo);
    const lensGlowMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float d = length(p);
          float pulse = 0.96 + 0.04 * sin(uTime * 1.2);

          // Tight blazing photon edge around r ~ 0.27 (sphere radius relative to corona plane)
          float photonEdge = exp(-pow((d - 0.28) * 16.0, 2.0)) * 0.95;
          // Broad atmospheric Gargantua lens glow
          float corona = exp(-d * 4.2) * 0.55;
          // Horizontal accretion wing bloom
          float wing = exp(-abs(p.y) * 9.5) * exp(-abs(p.x) * 1.9) * 0.42;

          float mask = smoothstep(0.20, 0.26, d) * smoothstep(1.0, 0.56, d);
          float intensity = (photonEdge + corona + wing) * mask * pulse;
          vec3 col = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 1.0, 1.0), clamp(photonEdge * 1.4, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(intensity, 0.0, 0.92));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materials.push(lensGlowMat);
    const lensGlowMesh = new THREE.Mesh(lensGlowGeo, lensGlowMat);
    lensGlowMesh.position.z = -0.35;
    holeGroup.add(lensGlowMesh);

    // 3b. Pitch-Black Event Horizon Center
    const coreGeo = new THREE.SphereGeometry(0.96, 48, 36);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    geometries.push(coreGeo);
    materials.push(coreMat);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    holeGroup.add(coreMesh);

    // 3c. Photon Horizon Torus + Lensing Halo Torus
    const photonTorusGeo = new THREE.TorusGeometry(0.99, 0.026, 20, 140);
    const photonTorusMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(clamp(1.0 - abs(dot(vNormal, vViewDir)), 0.0, 1.0), 0.7);
          float glow = 0.65 + 0.35 * rim + 0.08 * sin(uTime * 1.8);
          gl_FragColor = vec4(vec3(1.0, 0.99, 1.0), clamp(glow, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    geometries.push(photonTorusGeo);
    materials.push(photonTorusMat);
    const photonTorusMesh = new THREE.Mesh(photonTorusGeo, photonTorusMat);
    holeGroup.add(photonTorusMesh);

    const lensTorusGeo = new THREE.TorusGeometry(1.16, 0.055, 24, 150);
    const lensTorusMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float streak = 0.65 + 0.35 * sin(vUv.x * 37.699 + uTime * 1.3);
          float fresnel = pow(max(0.0, dot(vNormal, vViewDir)), 0.65);
          vec3 col = mix(vec3(0.76, 0.88, 1.0), vec3(1.0), fresnel);
          gl_FragColor = vec4(col, clamp(fresnel * streak * 0.78, 0.0, 0.9));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    geometries.push(lensTorusGeo);
    materials.push(lensTorusMat);
    const lensTorusMesh = new THREE.Mesh(lensTorusGeo, lensTorusMat);
    lensTorusMesh.rotation.x = Math.PI * 0.09;
    lensTorusMesh.rotation.y = 0.16;
    holeGroup.add(lensTorusMesh);

    // 3d. Swirling Custom-Shader Accretion Glow Disc
    const discGeo = new THREE.RingGeometry(1.04, 3.65, 160, 28);
    geometries.push(discGeo);

    const discMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vLocalPos;

        void main() {
          float r = length(vLocalPos.xy);
          float theta = atan(vLocalPos.y, vLocalPos.x);

          float normR = clamp((r - 1.04) / (3.65 - 1.04), 0.0, 1.0);

          // Multi-frequency rotating accretion rings and plasma wisps
          float spiral1 = 0.5 + 0.5 * sin(theta * 3.0 - r * 7.5 + uTime * 1.15);
          float spiral2 = 0.5 + 0.5 * sin(theta * 7.0 + r * 13.0 - uTime * 1.75);
          float bands = 0.55 + 0.45 * sin(r * 19.0 - uTime * 1.2 + spiral1 * 1.8);

          // Inner photon blast peaking near inner edge and smoothly decaying outward
          float innerHeat = exp(-normR * 4.4);
          float radialEnvelope = smoothstep(0.0, 0.07, normR) * pow(1.0 - normR, 1.65);

          // Subtle relativistic beaming asymmetry
          float doppler = 0.82 + 0.25 * cos(theta - 0.5);

          float brightness = radialEnvelope * (0.5 + 0.55 * bands * (0.6 + 0.4 * spiral2)) * doppler + innerHeat * 0.48;

          vec3 outerTint = vec3(0.74, 0.85, 1.0);
          vec3 coreWhite = vec3(1.0, 1.0, 1.0);
          vec3 col = mix(outerTint, coreWhite, clamp(innerHeat + 0.35 * bands, 0.0, 1.0));

          gl_FragColor = vec4(col, clamp(brightness * 0.92, 0.0, 0.98));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    materials.push(discMat);

    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.rotation.x = Math.PI * 0.41;
    discMesh.rotation.z = -0.15;
    holeGroup.add(discMesh);

    // Secondary outer tilted accretion dust halo torus (soft volumetric glow instead of thin wire)
    const outerTorusGeo = new THREE.TorusGeometry(1.92, 0.14, 16, 150);
    const outerTorusMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float falloff = pow(max(0.0, dot(vNormal, vViewDir)), 2.2);
          gl_FragColor = vec4(vec3(0.84, 0.91, 1.0), falloff * 0.22);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    geometries.push(outerTorusGeo);
    materials.push(outerTorusMat);
    const outerTorusMesh = new THREE.Mesh(outerTorusGeo, outerTorusMat);
    outerTorusMesh.rotation.x = Math.PI * 0.41;
    outerTorusMesh.rotation.z = -0.15;
    holeGroup.add(outerTorusMesh);

    // =========================================================================
    // 4. Cute Dog Silhouette Particle Cloud + Swirling Stream to Black Hole
    // =========================================================================
    const dogSample = sampleDogSilhouetteParticles(4200);
    const dogGeo = new THREE.BufferGeometry();
    dogGeo.setAttribute('position', new THREE.BufferAttribute(dogSample.positions, 3));
    dogGeo.setAttribute('aSeed', new THREE.BufferAttribute(dogSample.seeds, 3));
    dogGeo.setAttribute('aSize', new THREE.BufferAttribute(dogSample.sizes, 1));
    dogGeo.setAttribute('aEdge', new THREE.BufferAttribute(dogSample.edges, 1));
    geometries.push(dogGeo);

    const dogMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uStreamTarget: { value: new THREE.Vector3().subVectors(holeAnchor, dogAnchor) },
        uDogScale: { value: isDesktopLayout ? 1.0 : 0.66 },
      },
      vertexShader: `
        attribute vec3 aSeed;
        attribute float aSize;
        attribute float aEdge;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform vec2 uMouse;
        uniform vec3 uStreamTarget;
        uniform float uDogScale;

        varying float vPhase;
        varying float vSpeed;
        varying float vLifeAlpha;
        varying float vEdge;

        void main() {
          float phase = aSeed.x;
          float role = aSeed.y;
          float speedVar = aSeed.z;

          vec3 basePos = position;

          // Slow idle floating & gentle shimmer sway across all dog particles
          float floatY = sin(uTime * 1.15 + phase * 6.28318) * 0.045;
          float floatX = cos(uTime * 0.85 + phase * 6.28318) * 0.025;
          basePos.xy += vec2(floatX, floatY);

          vec3 finalLocal = basePos;
          float lifeAlpha = 1.0;

          // ~28% of particles continuously detach and swirl in a galaxy stream to the Black Hole
          if (role >= 0.72) {
            float cycle = fract(uTime * (0.105 + speedVar * 0.095) + phase);
            float t = smoothstep(0.06, 0.94, cycle);

            // Curved galaxy bridge arc from dog -> upper arch -> swirling into Gargantua
            vec3 ctrl = uStreamTarget * 0.48 + vec3(0.0, 0.65 + (speedVar - 0.5) * 0.7, 0.45);
            vec3 bezierPos =
              (1.0 - t) * (1.0 - t) * basePos +
              2.0 * (1.0 - t) * t * ctrl +
              t * t * (uStreamTarget / uDogScale);

            // Galactic vortex swirl tightening around the Black Hole accretion ring
            float swirlAngle = t * t * 9.0 + phase * 6.28318;
            float swirlRadius = mix(0.18, 1.38, smoothstep(0.15, 0.75, t)) * mix(1.0, 0.58, smoothstep(0.75, 1.0, t));
            vec3 vortexOffset = vec3(
              cos(swirlAngle) * swirlRadius * 0.82,
              sin(swirlAngle) * swirlRadius * 0.34,
              sin(swirlAngle) * swirlRadius * 0.62
            );

            finalLocal = bezierPos + vortexOffset * smoothstep(0.08, 0.45, t);
            lifeAlpha = smoothstep(0.0, 0.12, cycle) * (1.0 - smoothstep(0.84, 1.0, cycle));
          }

          // Smooth mouse parallax follow
          finalLocal.xy += uMouse * (0.28 + 0.14 * speedVar);

          vec4 mvPosition = modelViewMatrix * vec4(finalLocal, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float atten = 14.5 / max(1.5, -mvPosition.z);
          gl_PointSize = aSize * uPixelRatio * atten * mix(0.95, 1.35, aEdge);

          vPhase = phase;
          vSpeed = speedVar;
          vLifeAlpha = lifeAlpha;
          vEdge = aEdge;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying float vPhase;
        varying float vSpeed;
        varying float vLifeAlpha;
        varying float vEdge;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          float core = smoothstep(0.22, 0.0, d);
          float halo = pow(smoothstep(0.5, 0.0, d), 2.1);
          float shimmer = 0.74 + 0.26 * sin(uTime * (2.0 + vSpeed * 2.4) + vPhase * 28.0);

          vec3 col = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 1.0, 1.0), clamp(core + vEdge * 0.35, 0.0, 1.0));
          float alpha = (halo * 0.72 + core * 0.92) * shimmer * vLifeAlpha;

          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materials.push(dogMat);

    const dogPoints = new THREE.Points(dogGeo, dogMat);
    dogPoints.position.copy(dogAnchor);
    if (!isDesktopLayout) {
      dogPoints.scale.setScalar(0.66);
    }
    dogPoints.frustumCulled = false;
    scene.add(dogPoints);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
      },
      { threshold: 0.02 },
    );
    observer.observe(section);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const handleContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = section.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerRef.current.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(-(((e.clientY - rect.top) / rect.height) * 2 - 1), -1, 1);
    };
    section.addEventListener('pointermove', handlePointerMove);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1440;
      const h = container.clientHeight || 900;
      const desktop = w >= 900;

      camera.aspect = w / h;
      camera.position.z = desktop ? 7.8 : 9.6;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      dogAnchor.set(desktop ? -2.35 : -0.95, desktop ? 1.05 : 1.38, 0.1);
      holeAnchor.set(desktop ? 2.15 : 1.02, desktop ? 0.32 : 1.25, -0.1);

      dogPoints.position.copy(dogAnchor);
      dogPoints.scale.setScalar(desktop ? 1.0 : 0.66);
      holeGroup.position.copy(holeAnchor);
      holeGroup.scale.setScalar(desktop ? 1.0 : 0.62);

      dogMat.uniforms.uDogScale.value = desktop ? 1.0 : 0.66;
      dogMat.uniforms.uStreamTarget.value.subVectors(holeAnchor, dogAnchor);
    };
    window.addEventListener('resize', handleResize);

    const startTime = performance.now();
    let prevTime = startTime;
    let frameId = 0;
    let disposed = false;
    let smoothMouseX = 0;
    let smoothMouseY = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 10);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 90);
        }
      };
      frameId = window.setTimeout(poll, 10);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - prevTime) / 1000, 0.08);
      const elapsed = (now - startTime) / 1000;
      prevTime = now;

      if (visibleRef.current) {
        smoothMouseX = THREE.MathUtils.damp(smoothMouseX, pointerRef.current.x, 4.5, dt);
        smoothMouseY = THREE.MathUtils.damp(smoothMouseY, pointerRef.current.y, 4.5, dt);

        starMat.uniforms.uTime.value = elapsed;
        starMat.uniforms.uMouse.value.set(smoothMouseX, smoothMouseY);

        dogMat.uniforms.uTime.value = elapsed;
        dogMat.uniforms.uMouse.value.set(smoothMouseX, smoothMouseY);

        lensGlowMat.uniforms.uTime.value = elapsed;
        photonTorusMat.uniforms.uTime.value = elapsed;
        lensTorusMat.uniforms.uTime.value = elapsed;
        discMat.uniforms.uTime.value = elapsed;

        // Subtle Gargantua rotation & pointer response
        const targetHoleRotY = smoothMouseX * 0.16 + scrollRef.current * 0.75;
        const targetHoleRotX = -smoothMouseY * 0.12;
        holeGroup.rotation.y = THREE.MathUtils.damp(holeGroup.rotation.y, targetHoleRotY, 3.2, dt);
        holeGroup.rotation.x = THREE.MathUtils.damp(holeGroup.rotation.x, targetHoleRotX, 3.2, dt);
        outerTorusMesh.rotation.y = elapsed * 0.09;
        lensTorusMesh.rotation.z = elapsed * 0.06;

        // Subtle camera parallax
        camera.position.x = THREE.MathUtils.damp(camera.position.x, smoothMouseX * 0.24, 3.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 0.15 + smoothMouseY * 0.18, 3.5, dt);
        camera.lookAt(0, 0.15, 0);

        // Animate shooting stars across the deep sky
        for (let i = 0; i < shootingStars.length; i++) {
          const s = shootingStars[i];
          const t = (elapsed + s.phaseOffset) % s.cycleLen;
          const activeDur = 1.1;
          if (t < activeDur) {
            const p = t / activeDur;
            const dist = p * s.speed;
            s.mesh.position.set(
              s.startX + s.dirX * dist,
              s.startY + s.dirY * dist,
              s.startZ,
            );
            s.material.uniforms.uOpacity.value =
              Math.sin(p * Math.PI) * 0.92;
          } else {
            s.material.uniforms.uOpacity.value = 0;
          }
        }

        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      observer.disconnect();
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      section.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section
      id="top"
      ref={sectionRef}
      aria-label="Introduction"
      className="relative flex min-h-screen items-end overflow-hidden border-b border-[#EDEDED]/14 bg-[#02040d] pt-24 pb-12 sm:pb-16"
    >
      {/* Full-screen Deep Space Three.js Galaxy Canvas */}
      <div
        ref={canvasMountRef}
        data-testid="hero-three-canvas"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      />

      {webglFailed && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-end pr-16 opacity-65"
        >
          <div className="h-[340px] w-[340px] rounded-full border border-white/25 bg-[radial-gradient(circle,rgba(0,0,0,1)_42%,rgba(237,237,237,0.32)_46%,rgba(0,0,0,0)_70%)]" />
        </div>
      )}

      {/* Subtle bottom readability gradient leaving dog silhouette & black hole glowing cleanly */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-80 z-0 bg-gradient-to-t from-[#02040d] via-[#02040d]/55 to-transparent"
      />

      {/* Bottom-left Stacked Editorial Hero Statement */}
      <div className="relative z-10 mx-auto w-full max-w-[1360px] px-4 sm:px-8">
        <div className="max-w-2xl">
          <p className="font-mono-tabular text-xs sm:text-sm tracking-[0.16em] uppercase text-[#38BDF8] animate-editorial-rise">
            {OWNER_PROFILE.ownerName} — {OWNER_PROFILE.roleTitle}
          </p>

          <h1
            className="mt-4 font-display text-5xl sm:text-7xl lg:text-[82px] font-bold tracking-[-0.03em] leading-[0.98] text-[#EDEDED] text-balance animate-editorial-rise"
            style={{ animationDelay: '90ms' }}
          >
            <span className="block text-[#EDEDED]">You imagine it</span>
            <span className="block text-cerulean-rose">we build it</span>
          </h1>

          <p
            className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-[#CBD5EA] animate-editorial-rise"
            style={{ animationDelay: '180ms' }}
          >
            {OWNER_PROFILE.heroSupporting}
          </p>

          <div
            className="mt-7 flex flex-wrap items-center gap-4 animate-editorial-rise"
            style={{ animationDelay: '260ms' }}
          >
            <a
              href="#contact"
              className="btn-editorial-primary rounded-full px-6 py-3 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <span>Start a project</span>
              <ArrowRight className="h-4 w-4" />
            </a>

            <a
              href="#work"
              className="btn-editorial-outline rounded-full px-6 py-3 text-sm font-medium whitespace-nowrap shrink-0"
            >
              <span>See the work</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
