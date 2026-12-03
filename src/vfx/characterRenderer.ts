export interface FaceAnchor {
  eyeMidX: number; // normalized [0..1] on canvas
  eyeMidY: number; // normalized [0..1] on canvas
  faceWidthNorm: number; // normalized width relative to canvas width
  rollAngle: number; // radians
}

interface VoidParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'mote' | 'ring';
}

const CHARACTER_ASSET_URL =
  '/assets/aistudio/how-to-draw-gojo-satoru-from-jujutsu-kaisen-featured-image-1200_6caf5570.png';

export class CharacterRenderer {
  private charCanvas: HTMLCanvasElement;
  private charReady = false;
  private particles: VoidParticle[] = [];
  private wasActive = false;
  private transformStartTime = 0;

  // Smoothed face anchor state
  private smoothX = 0.5;
  private smoothY = 0.44;
  private smoothFaceW = 0.24;
  private smoothAngle = 0;
  private hasFaceLock = false;

  constructor() {
    this.charCanvas = document.createElement('canvas');
    this.loadAndProcessCharacter();
  }

  public clear(): void {
    this.particles = [];
    this.wasActive = false;
    this.hasFaceLock = false;
  }

  private loadAndProcessCharacter(): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 720;
      this.charCanvas.width = size;
      this.charCanvas.height = size;
      const ctx = this.charCanvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, size, size);
      const imageData = ctx.getImageData(0, 0, size, size);
      const data = imageData.data;

      // Remove bottom-right corner watermark region cleanly
      for (let y = Math.floor(size * 0.96); y < size; y++) {
        for (let x = Math.floor(size * 0.84); x < size; x++) {
          data[(y * size + x) * 4 + 3] = 0;
        }
      }

      // Edge-seeded BFS flood-fill to key out outer white background
      // while preserving Gojo's white hair inside the dark outlines.
      const visited = new Uint8Array(size * size);
      const queue = new Int32Array(size * size);
      let head = 0;
      let tail = 0;

      const isWhiteBg = (idx: number) => {
        const p = idx * 4;
        return data[p] > 232 && data[p + 1] > 232 && data[p + 2] > 232;
      };

      // Seed top, bottom, left, and right outer borders
      for (let x = 0; x < size; x++) {
        const top = x;
        const bot = (size - 1) * size + x;
        if (!visited[top] && isWhiteBg(top)) {
          visited[top] = 1;
          queue[tail++] = top;
        }
        if (!visited[bot] && isWhiteBg(bot)) {
          visited[bot] = 1;
          queue[tail++] = bot;
        }
      }
      for (let y = 0; y < size; y++) {
        const left = y * size;
        const right = y * size + (size - 1);
        if (!visited[left] && isWhiteBg(left)) {
          visited[left] = 1;
          queue[tail++] = left;
        }
        if (!visited[right] && isWhiteBg(right)) {
          visited[right] = 1;
          queue[tail++] = right;
        }
      }

      while (head < tail) {
        const cur = queue[head++];
        data[cur * 4 + 3] = 0;

        const cx = cur % size;
        const cy = (cur - cx) / size;

        // 4-connected neighbors
        if (cx > 0) {
          const n = cur - 1;
          if (!visited[n] && isWhiteBg(n)) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cx < size - 1) {
          const n = cur + 1;
          if (!visited[n] && isWhiteBg(n)) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = cur - size;
          if (!visited[n] && isWhiteBg(n)) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy < size - 1) {
          const n = cur + size;
          if (!visited[n] && isWhiteBg(n)) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      this.charReady = true;
    };
    img.src = CHARACTER_ASSET_URL;
  }

  public triggerExpansionBurst(width: number, height: number): void {
    const cx = this.smoothX * width;
    const cy = this.smoothY * height;

    // Expanding domain expansion shockwaves
    this.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: 24,
      life: 0,
      maxLife: 0.65,
      color: '#C084FC',
      kind: 'ring',
    });
    this.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: 12,
      life: 0,
      maxLife: 0.5,
      color: '#38BDF8',
      kind: 'ring',
    });

    const colors = ['#C084FC', '#818CF8', '#38BDF8', '#F0ABFC'];
    for (let i = 0; i < 65; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 140 + Math.random() * 480;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 6,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.65,
        color: colors[i % colors.length],
        kind: 'mote',
      });
    }
  }

  public renderCharacter(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dt: number,
    characterActive: boolean,
    faceAnchor: FaceAnchor | null
  ): void {
    if (characterActive && !this.wasActive) {
      this.transformStartTime = performance.now();
      this.triggerExpansionBurst(width, height);
    }
    this.wasActive = characterActive;

    // Smoothly track user's live head position and tilt
    if (faceAnchor) {
      const alpha = this.hasFaceLock ? 0.36 : 1.0;
      this.smoothX += (faceAnchor.eyeMidX - this.smoothX) * alpha;
      this.smoothY += (faceAnchor.eyeMidY - this.smoothY) * alpha;
      this.smoothFaceW += (faceAnchor.faceWidthNorm - this.smoothFaceW) * alpha;
      this.smoothAngle += (faceAnchor.rollAngle - this.smoothAngle) * alpha;
      this.hasFaceLock = true;
    }

    // Spawn continuous subtle Limitless aura motes while transformed
    if (characterActive && Math.random() < 0.75) {
      const colors = ['#A855F7', '#38BDF8', '#818CF8'];
      const ang = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 140;
      this.particles.push({
        x: this.smoothX * width + Math.cos(ang) * dist,
        y: this.smoothY * height + Math.sin(ang) * dist,
        vx: Math.cos(ang) * 35,
        vy: -55 - Math.random() * 85,
        size: 2.5 + Math.random() * 4,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.6,
        color: colors[Math.floor(Math.random() * colors.length)],
        kind: 'mote',
      });
    }

    // Step particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'ring') {
        p.size += 680 * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
      }
    }

    if (characterActive) {
      const elapsed = (performance.now() - this.transformStartTime) / 1000;
      const popScale = Math.min(1, 0.72 + (elapsed / 0.25) * 0.28);

      const cx = this.smoothX * width;
      const cy = this.smoothY * height;

      // Infinite Void / Hollow Purple cosmic aura behind character
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const auraR = Math.max(width, height) * 0.42;
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, auraR);
      grad.addColorStop(0, 'rgba(139, 92, 246, 0.42)');
      grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.22)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw transformed character aligned to user's face & shoulders
      if (this.charReady) {
        // Gojo's face spans ~0.32 of the square sprite width; eyes sit at (0.50, 0.50)
        const baseSize = Math.max(
          (this.smoothFaceW * width) / 0.31,
          height * 0.72
        );
        const drawSize = baseSize * popScale;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.smoothAngle);
        ctx.drawImage(
          this.charCanvas,
          -drawSize * 0.5,
          -drawSize * 0.49,
          drawSize,
          drawSize
        );
        ctx.restore();
      }
    }

    // Render Domain Expansion particles & rings on top
    if (this.particles.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of this.particles) {
        const t = p.life / p.maxLife;
        const alpha = 1 - t;
        if (p.kind === 'ring') {
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = alpha * 0.9;
          ctx.lineWidth = 5 * (1 - t * 0.6);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.9;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.3), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}
