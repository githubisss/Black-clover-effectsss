import {
  DetectedHand,
  ELEMENT_DEFINITIONS,
  ElementType,
  LandmarkPoint,
  PhysicsConfig,
} from '../types/elements';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  element: ElementType;
  kind: 'flame' | 'ember' | 'droplet' | 'ripple' | 'spark' | 'gale' | 'shard' | 'shockwave' | 'stream';
  angle: number;
  spin: number;
  hueShift: number;
  orbitCenter?: { x: number; y: number };
  orbitRadius?: number;
}

interface BoltSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  alpha: number;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

export class ElementalEngine {
  private particles: Particle[] = [];
  private readonly maxParticles = 1800;
  private time = 0;
  private prevHandElements = new Map<number, ElementType>();

  public clear(): void {
    this.particles = [];
    this.prevHandElements.clear();
  }

  public updateAndRender(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    hands: DetectedHand[],
    config: PhysicsConfig,
    dtSeconds: number,
    skipClear = false
  ): void {
    const dt = Math.min(dtSeconds, 0.05);
    this.time += dt;

    if (!skipClear) {
      ctx.clearRect(0, 0, width, height);
    }

    const activeIndices = new Set<number>();

    // Spawn particles & trigger explosive ignition bursts when switching elements
    for (const hand of hands) {
      activeIndices.add(hand.handIndex);
      const prevEl = this.prevHandElements.get(hand.handIndex) ?? ElementType.NONE;
      if (hand.element !== ElementType.NONE && hand.element !== prevEl) {
        this.spawnIgnitionExplosion(hand, width, height, config);
      }
      this.prevHandElements.set(hand.handIndex, hand.element);

      if (hand.element === ElementType.NONE) continue;
      this.spawnForHand(hand, width, height, config);
    }

    for (const idx of this.prevHandElements.keys()) {
      if (!activeIndices.has(idx)) {
        this.prevHandElements.delete(idx);
      }
    }

    // Update particle physics
    this.stepParticles(dt, config);

    // Render ambient glow & particles using additive blending for luminous energy
    ctx.save();
    for (const hand of hands) {
      if (hand.element === ElementType.NONE) continue;
      this.renderHandAura(ctx, hand, width, height, config);
    }

    this.renderParticles(ctx);

    // Render procedural lightning bolts on top for razor-sharp electric arcs
    for (const hand of hands) {
      if (hand.element === ElementType.LIGHTNING) {
        this.renderLightningForHand(ctx, hand, width, height, config);
      }
    }

    // Dual-hand plasma bridge if 2 hands are visible and at least one is Lightning
    if (
      hands.length >= 2 &&
      (hands[0].element === ElementType.LIGHTNING ||
        hands[1].element === ElementType.LIGHTNING)
    ) {
      const p1 = {
        x: hands[0].palmCenter.x * width,
        y: hands[0].palmCenter.y * height,
      };
      const p2 = {
        x: hands[1].palmCenter.x * width,
        y: hands[1].palmCenter.y * height,
      };
      this.drawJaggedBolt(ctx, p1.x, p1.y, p2.x, p2.y, 64, 4.4, 1.0);
      this.drawJaggedBolt(ctx, p1.x, p1.y, p2.x, p2.y, 40, 2.4, 0.85);
      this.drawJaggedBolt(ctx, p1.x, p1.y, p2.x, p2.y, 28, 1.6, 0.75);
    }

    ctx.restore();

    // Render anatomical CV hand landmarks if toggled on
    if (config.showSkeleton) {
      for (const hand of hands) {
        if (hand.landmarks.length === 21) {
          this.renderHandSkeleton(ctx, hand, width, height);
        }
      }
    }
  }

  private spawnIgnitionExplosion(
    hand: DetectedHand,
    width: number,
    height: number,
    config: PhysicsConfig
  ): void {
    const px = hand.palmCenter.x * width;
    const py = hand.palmCenter.y * height;
    const scale = Math.max(1, config.intensity);

    // Expanding shockwave ring on sign switch
    this.particles.push({
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      size: 18,
      life: 0,
      maxLife: 0.45,
      element: hand.element,
      kind: 'shockwave',
      angle: 0,
      spin: 0,
      hueShift: 1,
    });

    const burstCount = hand.element === ElementType.FIRE ? Math.round(52 * scale) : Math.round(34 * scale);
    for (let i = 0; i < burstCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (180 + Math.random() * 460) * scale;

      if (hand.element === ElementType.FIRE) {
        this.particles.push({
          x: px + (Math.random() - 0.5) * 24,
          y: py + (Math.random() - 0.5) * 24,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 140,
          size: (24 + Math.random() * 38) * scale,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          element: ElementType.FIRE,
          kind: i % 3 === 0 ? 'ember' : 'flame',
          angle: ang,
          spin: (Math.random() - 0.5) * 6,
          hueShift: Math.random(),
        });
      } else if (hand.element === ElementType.WATER) {
        this.particles.push({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd * 0.9,
          vy: Math.sin(ang) * spd * 0.9 - 90,
          size: 7 + Math.random() * 14,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.4,
          element: ElementType.WATER,
          kind: 'droplet',
          angle: ang,
          spin: 0,
          hueShift: Math.random(),
        });
      } else if (hand.element === ElementType.LIGHTNING) {
        this.particles.push({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd * 1.4,
          vy: Math.sin(ang) * spd * 1.4,
          size: 3 + Math.random() * 4.5,
          life: 0,
          maxLife: 0.22 + Math.random() * 0.2,
          element: ElementType.LIGHTNING,
          kind: 'spark',
          angle: ang,
          spin: 0,
          hueShift: Math.random(),
        });
      } else if (hand.element === ElementType.WIND) {
        this.particles.push({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd * 1.1,
          vy: Math.sin(ang) * spd * 1.1,
          size: 4 + Math.random() * 7,
          life: 0,
          maxLife: 0.5 + Math.random() * 0.35,
          element: ElementType.WIND,
          kind: 'gale',
          angle: ang,
          spin: 8,
          hueShift: Math.random(),
          orbitCenter: { x: px, y: py },
          orbitRadius: 40 + Math.random() * 70,
        });
      } else if (hand.element === ElementType.EARTH) {
        this.particles.push({
          x: px,
          y: py,
          vx: Math.cos(ang) * spd * 0.75,
          vy: Math.sin(ang) * spd * 0.75 - 120,
          size: 10 + Math.random() * 16,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.4,
          element: ElementType.EARTH,
          kind: 'shard',
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 7,
          hueShift: Math.random(),
        });
      }
    }
  }

  private spawnForHand(
    hand: DetectedHand,
    width: number,
    height: number,
    config: PhysicsConfig
  ): void {
    const px = hand.palmCenter.x * width;
    const py = hand.palmCenter.y * height;
    const vxHand = hand.velocity.x * width * 24;
    const vyHand = hand.velocity.y * height * 24;
    const countScale = config.intensity;
    const turb = config.turbulence;

    if (this.particles.length >= this.maxParticles) {
      this.particles.splice(0, Math.floor(45 * countScale));
    }

    switch (hand.element) {
      case ElementType.FIRE: {
        // Explosive multi-jet inferno from palm + all 5 fingertips
        const emitters = [
          { x: px, y: py, weight: 1.35 },
          ...hand.fingertips.map((ft) => ({
            x: ft.x * width,
            y: ft.y * height,
            weight: 0.9,
          })),
        ];

        const spawnCount = Math.max(12, Math.round(22 * countScale));
        for (let i = 0; i < spawnCount; i++) {
          const em = emitters[i % emitters.length];
          const spread = 30 * em.weight;
          const blastAngle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45 * turb;
          const blastSpeed = (230 + Math.random() * 340) * countScale;
          this.particles.push({
            x: em.x + (Math.random() - 0.5) * spread,
            y: em.y + (Math.random() - 0.5) * spread * 0.8,
            vx: Math.cos(blastAngle) * blastSpeed * 0.65 + vxHand * 0.35,
            vy: Math.sin(blastAngle) * blastSpeed + vyHand * 0.25,
            size: (22 + Math.random() * 36) * em.weight * (0.85 + countScale * 0.45),
            life: 0,
            maxLife: (0.45 + Math.random() * 0.48) * (0.55 + config.trailPersistence * 0.65),
            element: ElementType.FIRE,
            kind: 'flame',
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 5,
            hueShift: Math.random(),
          });
        }

        // Violent radial fireball blasts & shockwaves
        if (Math.random() < 0.32 * countScale) {
          this.particles.push({
            x: px,
            y: py,
            vx: 0,
            vy: 0,
            size: 16,
            life: 0,
            maxLife: 0.36,
            element: ElementType.FIRE,
            kind: 'shockwave',
            angle: 0,
            spin: 0,
            hueShift: 0.9,
          });
        }

        // Dense shower of roaring embers flying outward across frame
        const emberCount = Math.max(5, Math.round(10 * countScale));
        for (let i = 0; i < emberCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 120 + Math.random() * 360 * turb;
          this.particles.push({
            x: px + (Math.random() - 0.5) * 90,
            y: py + (Math.random() - 0.5) * 70,
            vx: Math.cos(ang) * spd * 0.8 + vxHand * 0.45,
            vy: -220 - Math.random() * 360 + Math.sin(ang) * 140,
            size: 2.5 + Math.random() * 4.5,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.85,
            element: ElementType.FIRE,
            kind: 'ember',
            angle: 0,
            spin: 0,
            hueShift: Math.random(),
          });
        }
        break;
      }

      case ElementType.WATER: {
        // High-pressure hydro geysers & swirling water streams
        const tips = hand.fingertips.length > 0 ? hand.fingertips : [{ x: hand.palmCenter.x, y: hand.palmCenter.y }];
        const activeTips = tips.slice(0, 3);
        const dropletCount = Math.max(10, Math.round(18 * countScale));

        for (let i = 0; i < dropletCount; i++) {
          const tip = activeTips[i % activeTips.length];
          const tx = tip.x * width;
          const ty = tip.y * height;
          const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
          const speed = (120 + Math.random() * 240) * turb * (0.85 + countScale * 0.3);
          this.particles.push({
            x: tx + (Math.random() - 0.5) * 24,
            y: ty + (Math.random() - 0.5) * 24,
            vx: Math.cos(angle) * speed + vxHand * 0.55,
            vy: Math.sin(angle) * speed - 90 + vyHand * 0.55,
            size: 6 + Math.random() * 14 * (0.8 + countScale * 0.4),
            life: 0,
            maxLife: (0.55 + Math.random() * 0.55) * (0.55 + config.trailPersistence * 0.6),
            element: ElementType.WATER,
            kind: i % 4 === 0 ? 'stream' : 'droplet',
            angle,
            spin: (Math.random() - 0.5) * 4,
            hueShift: Math.random(),
          });
        }

        // Frequent expanding tidal ripple rings
        if (Math.random() < 0.42 * countScale) {
          this.particles.push({
            x: px,
            y: py,
            vx: vxHand * 0.18,
            vy: vyHand * 0.18,
            size: 24,
            life: 0,
            maxLife: 0.72,
            element: ElementType.WATER,
            kind: 'ripple',
            angle: 0,
            spin: 0,
            hueShift: Math.random(),
          });
        }
        break;
      }

      case ElementType.LIGHTNING: {
        // High-voltage plasma spark discharges
        const sparkCount = Math.max(8, Math.round(15 * countScale));
        for (let i = 0; i < sparkCount; i++) {
          const useTip = hand.fingertips.length > 0 && Math.random() < 0.75;
          const origin = useTip
            ? hand.fingertips[i % hand.fingertips.length]
            : hand.palmCenter;
          const ang = Math.random() * Math.PI * 2;
          const spd = (200 + Math.random() * 420) * turb;
          this.particles.push({
            x: origin.x * width,
            y: origin.y * height,
            vx: Math.cos(ang) * spd + vxHand * 0.4,
            vy: Math.sin(ang) * spd + vyHand * 0.4,
            size: 2.5 + Math.random() * 4.5,
            life: 0,
            maxLife: 0.18 + Math.random() * 0.28,
            element: ElementType.LIGHTNING,
            kind: 'spark',
            angle: ang,
            spin: 0,
            hueShift: Math.random(),
          });
        }
        if (Math.random() < 0.25 * countScale) {
          this.particles.push({
            x: px,
            y: py,
            vx: 0,
            vy: 0,
            size: 16,
            life: 0,
            maxLife: 0.28,
            element: ElementType.LIGHTNING,
            kind: 'shockwave',
            angle: 0,
            spin: 0,
            hueShift: 0.5,
          });
        }
        break;
      }

      case ElementType.WIND: {
        // Roaring cyclone vortex ribbons
        const galeCount = Math.max(10, Math.round(18 * countScale));
        for (let i = 0; i < galeCount; i++) {
          const angle = this.time * 7.5 + (i / galeCount) * Math.PI * 2 + Math.random() * 0.5;
          const radius = 32 + Math.random() * 125 * turb;
          const tangential = (240 + Math.random() * 190) * (0.85 + countScale * 0.3);
          this.particles.push({
            x: px + Math.cos(angle) * radius,
            y: py + Math.sin(angle) * radius,
            vx: -Math.sin(angle) * tangential + vxHand * 0.3,
            vy: Math.cos(angle) * tangential + vyHand * 0.3,
            size: 4 + Math.random() * 8,
            life: 0,
            maxLife: (0.48 + Math.random() * 0.48) * (0.55 + config.trailPersistence * 0.55),
            element: ElementType.WIND,
            kind: 'gale',
            angle,
            spin: 7 + Math.random() * 4,
            hueShift: Math.random(),
            orbitCenter: { x: px, y: py },
            orbitRadius: radius,
          });
        }
        break;
      }

      case ElementType.EARTH: {
        // Heavy erupting crystal shards & seismic shockwaves
        const shardCount = Math.max(4, Math.round(8 * countScale));
        for (let i = 0; i < shardCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 25 + Math.random() * 85;
          this.particles.push({
            x: px + Math.cos(ang) * dist,
            y: py + Math.sin(ang) * dist,
            vx: Math.cos(ang) * (65 + Math.random() * 90) + vxHand * 0.3,
            vy: -90 - Math.random() * 150 * countScale + vyHand * 0.3,
            size: 9 + Math.random() * 16 * (0.85 + countScale * 0.35),
            life: 0,
            maxLife: 0.65 + Math.random() * 0.55,
            element: ElementType.EARTH,
            kind: 'shard',
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 6,
            hueShift: Math.random(),
          });
        }
        if (Math.random() < 0.28 * countScale) {
          this.particles.push({
            x: px,
            y: py,
            vx: 0,
            vy: 0,
            size: 26,
            life: 0,
            maxLife: 0.6,
            element: ElementType.EARTH,
            kind: 'ripple',
            angle: 0,
            spin: 0,
            hueShift: Math.random(),
          });
        }
        break;
      }

      case ElementType.CLONE: {
        // Subtle silver-cyan chakra motes orbiting the crossed hand seal
        const sparkCount = Math.max(2, Math.round(4 * countScale));
        for (let i = 0; i < sparkCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 60 + Math.random() * 140;
          this.particles.push({
            x: px + (Math.random() - 0.5) * 35,
            y: py + (Math.random() - 0.5) * 35,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            size: 2 + Math.random() * 3,
            life: 0,
            maxLife: 0.32 + Math.random() * 0.25,
            element: ElementType.CLONE,
            kind: 'spark',
            angle: ang,
            spin: 0,
            hueShift: Math.random(),
          });
        }
        break;
      }

      case ElementType.CHARACTER: {
        // Limitless violet/cyan sparks orbiting hands
        const sparkCount = Math.max(3, Math.round(6 * countScale));
        for (let i = 0; i < sparkCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 210;
          this.particles.push({
            x: px + (Math.random() - 0.5) * 45,
            y: py + (Math.random() - 0.5) * 45,
            vx: Math.cos(ang) * spd + vxHand * 0.25,
            vy: Math.sin(ang) * spd - 60 + vyHand * 0.25,
            size: 2.5 + Math.random() * 3.5,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.3,
            element: ElementType.CHARACTER,
            kind: 'spark',
            angle: ang,
            spin: 0,
            hueShift: Math.random(),
          });
        }
        break;
      }
    }
  }

  private stepParticles(dt: number, config: PhysicsConfig): void {
    const turb = config.turbulence;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      p.angle += p.spin * dt;

      if (p.kind === 'flame') {
        p.vx += Math.sin(this.time * 12 + p.y * 0.04) * 380 * turb * dt;
        p.vy -= 260 * dt;
        p.vx *= 0.965;
      } else if (p.kind === 'ember') {
        p.vx += Math.cos(this.time * 15 + p.x * 0.05) * 420 * turb * dt;
        p.vy -= 130 * dt;
      } else if (p.kind === 'droplet' || p.kind === 'stream') {
        p.vy += 420 * dt;
        p.vx *= 0.985;
      } else if (p.kind === 'ripple') {
        p.size += 260 * dt;
      } else if (p.kind === 'shockwave') {
        p.size += 540 * dt;
      } else if (p.kind === 'gale' && p.orbitCenter && p.orbitRadius !== undefined) {
        p.orbitRadius += 60 * dt;
        const dx = p.orbitCenter.x - p.x;
        const dy = p.orbitCenter.y - p.y;
        p.vx += dx * 5.2 * dt;
        p.vy += dy * 5.2 * dt;
      } else if (p.kind === 'shard') {
        p.vy += 190 * dt;
        p.vx *= 0.96;
      } else if (p.kind === 'spark') {
        p.vx *= 0.91;
        p.vy *= 0.91;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private renderHandAura(
    ctx: CanvasRenderingContext2D,
    hand: DetectedHand,
    width: number,
    height: number,
    config: PhysicsConfig
  ): void {
    if (hand.element === ElementType.NONE) return;
    const def = ELEMENT_DEFINITIONS[hand.element];
    const px = hand.palmCenter.x * width;
    const py = hand.palmCenter.y * height;
    const pulse = 1 + Math.sin(this.time * 11 + hand.handIndex) * 0.14;
    const baseRadius = hand.element === ElementType.FIRE ? 165 : 135;
    const radius = (baseRadius + config.intensity * 75) * pulse;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(px, py, 6, px, py, radius);
    grad.addColorStop(0, `${def.secondaryHex}88`);
    grad.addColorStop(0.38, `${def.accentHex}55`);
    grad.addColorStop(1, `${def.accentHex}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const alpha = 1 - t;

      if (p.kind === 'flame') {
        const radius = p.size * (1 - t * 0.45);
        if (radius <= 0.5) continue;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
        if (t < 0.28) {
          grad.addColorStop(0, `rgba(255, 255, 235, ${alpha})`);
          grad.addColorStop(0.45, `rgba(251, 146, 60, ${alpha * 0.85})`);
          grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
        } else {
          grad.addColorStop(0, `rgba(249, 115, 22, ${alpha * 0.88})`);
          grad.addColorStop(0.55, `rgba(220, 38, 38, ${alpha * 0.62})`);
          grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ember') {
        ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
        ctx.lineWidth = p.size * 0.75;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else if (p.kind === 'droplet') {
        const radius = p.size * (1 - t * 0.3);
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
        grad.addColorStop(0, `rgba(240, 249, 255, ${alpha})`);
        grad.addColorStop(0.42, `rgba(56, 189, 248, ${alpha * 0.88})`);
        grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'stream') {
        ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.9})`;
        ctx.lineWidth = p.size * 0.45;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        ctx.stroke();
      } else if (p.kind === 'ripple') {
        const strokeColor =
          p.element === ElementType.EARTH
            ? `rgba(251, 191, 36, ${alpha * 0.9})`
            : `rgba(56, 189, 248, ${alpha * 0.85})`;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 3 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'shockwave') {
        const def =
          p.element !== ElementType.NONE ? ELEMENT_DEFINITIONS[p.element] : null;
        const hex = def ? def.glowHex : '#F8FAFC';
        ctx.strokeStyle = hex;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 5 * (1 - t * 0.65);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'spark') {
        ctx.strokeStyle = `rgba(224, 231, 255, ${alpha})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else if (p.kind === 'gale') {
        ctx.strokeStyle = `rgba(110, 231, 183, ${alpha * 0.95})`;
        ctx.lineWidth = p.size * 0.65;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.055, p.y - p.vy * 0.055);
        ctx.stroke();
      } else if (p.kind === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        const s = p.size * (1 - t * 0.28);
        ctx.fillStyle =
          p.hueShift > 0.5
            ? `rgba(245, 158, 11, ${alpha * 0.92})`
            : `rgba(253, 230, 138, ${alpha * 0.85})`;
        ctx.strokeStyle = `rgba(255, 251, 235, ${alpha * 0.95})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.72, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.72, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private renderLightningForHand(
    ctx: CanvasRenderingContext2D,
    hand: DetectedHand,
    width: number,
    height: number,
    config: PhysicsConfig
  ): void {
    const px = hand.palmCenter.x * width;
    const py = hand.palmCenter.y * height;
    const intensity = config.intensity;

    const tips = hand.fingertips.map((ft) => ({
      x: ft.x * width,
      y: ft.y * height,
    }));

    const indexTip = tips[1] ?? { x: px - 30, y: py - 85 };
    const pinkyTip = tips[4] ?? { x: px + 40, y: py - 70 };

    // Intense core bolts between palm and active fingertips
    this.drawJaggedBolt(ctx, px, py, indexTip.x, indexTip.y, 24, 3.2 * intensity, 1.0);
    this.drawJaggedBolt(ctx, px, py, indexTip.x, indexTip.y, 14, 1.8 * intensity, 0.8);
    if (hand.fingerStates.pinky) {
      this.drawJaggedBolt(ctx, px, py, pinkyTip.x, pinkyTip.y, 24, 3.0 * intensity, 1.0);
      this.drawJaggedBolt(ctx, indexTip.x, indexTip.y, pinkyTip.x, pinkyTip.y, 34, 2.8 * intensity, 0.95);
    }

    // Long screen-tearing forked arcs shooting outward
    const branchTargets = hand.fingerStates.pinky ? [indexTip, pinkyTip, { x: px, y: py }] : [indexTip, { x: px, y: py }];
    const burstCount = Math.max(5, Math.round(7 * intensity));
    for (let i = 0; i < burstCount; i++) {
      const origin = branchTargets[i % branchTargets.length];
      const ang = Math.random() * Math.PI * 2;
      const len = (100 + Math.random() * 195) * (0.8 + config.turbulence * 0.55);
      const ex = origin.x + Math.cos(ang) * len;
      const ey = origin.y + Math.sin(ang) * len;
      this.drawJaggedBolt(ctx, origin.x, origin.y, ex, ey, 34, 2.4 * intensity, 0.94);
    }
  }

  private drawJaggedBolt(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    displace: number,
    lineWidth: number,
    alpha: number
  ): void {
    const segments: BoltSegment[] = [];
    this.subdivideBolt(x1, y1, x2, y2, displace, 4, lineWidth, alpha, segments);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer electric violet-blue glow
    ctx.strokeStyle = `rgba(129, 140, 248, ${alpha * 0.65})`;
    ctx.lineWidth = lineWidth * 3.6;
    ctx.beginPath();
    for (const seg of segments) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.stroke();

    // Inner bright cyan-white core
    ctx.strokeStyle = `rgba(238, 242, 255, ${alpha})`;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    for (const seg of segments) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.stroke();
    ctx.restore();
  }

  private subdivideBolt(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    displace: number,
    depth: number,
    width: number,
    alpha: number,
    out: BoltSegment[]
  ): void {
    if (depth === 0) {
      out.push({ x1, y1, x2, y2, width, alpha });
      return;
    }
    const mx = (x1 + x2) * 0.5 + (Math.random() - 0.5) * displace;
    const my = (y1 + y2) * 0.5 + (Math.random() - 0.5) * displace;
    this.subdivideBolt(x1, y1, mx, my, displace * 0.52, depth - 1, width, alpha, out);
    this.subdivideBolt(mx, my, x2, y2, displace * 0.52, depth - 1, width, alpha, out);

    // Occasional lightning fork
    if (depth === 3 && Math.random() < 0.35) {
      const fx = mx + (Math.random() - 0.5) * displace * 2.2;
      const fy = my + (Math.random() - 0.5) * displace * 2.2;
      this.subdivideBolt(mx, my, fx, fy, displace * 0.4, 2, width * 0.65, alpha * 0.65, out);
    }
  }

  private renderHandSkeleton(
    ctx: CanvasRenderingContext2D,
    hand: DetectedHand,
    width: number,
    height: number
  ): void {
    const pts: LandmarkPoint[] = hand.landmarks;
    const accent =
      hand.element !== ElementType.NONE
        ? ELEMENT_DEFINITIONS[hand.element].glowHex
        : '#94A3B8';

    ctx.save();
    ctx.strokeStyle = `${accent}AA`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = pts[a];
      const pb = pts[b];
      ctx.moveTo(pa.x * width, pa.y * height);
      ctx.lineTo(pb.x * width, pb.y * height);
    }
    ctx.stroke();

    for (let i = 0; i < pts.length; i++) {
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.fillStyle = isTip ? '#F8FAFC' : accent;
      ctx.beginPath();
      ctx.arc(pts[i].x * width, pts[i].y * height, isTip ? 3.5 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
