import { ImageSegmenter } from '@mediapipe/tasks-vision';

export interface CloneSmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  alpha: number;
}

export class CloneRenderer {
  private maskCanvas: HTMLCanvasElement;
  private maskCtx: CanvasRenderingContext2D;
  private personCanvas: HTMLCanvasElement;
  private personCtx: CanvasRenderingContext2D;
  private maskImageData: ImageData | null = null;
  private hasValidMask = false;
  private smokePuffs: CloneSmokePuff[] = [];
  private cloneStartTime = 0;
  private wasActive = false;

  constructor() {
    this.maskCanvas = document.createElement('canvas');
    this.maskCanvas.width = 256;
    this.maskCanvas.height = 256;
    this.maskCtx = this.maskCanvas.getContext('2d')!;

    this.personCanvas = document.createElement('canvas');
    this.personCanvas.width = 640;
    this.personCanvas.height = 400;
    this.personCtx = this.personCanvas.getContext('2d')!;
  }

  public clear(): void {
    this.smokePuffs = [];
    this.wasActive = false;
    this.hasValidMask = false;
  }

  public triggerSmokeBurst(
    width: number,
    height: number,
    sealCenter?: { x: number; y: number }
  ): void {
    const spots = [
      { x: width * 0.24, y: height * 0.56 },
      { x: width * 0.76, y: height * 0.56 },
      { x: width * 0.5, y: height * 0.42 },
    ];
    if (sealCenter) {
      spots.push({ x: sealCenter.x * width, y: sealCenter.y * height });
    }

    for (const spot of spots) {
      for (let i = 0; i < 22; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 210;
        this.smokePuffs.push({
          x: spot.x + (Math.random() - 0.5) * 70,
          y: spot.y + (Math.random() - 0.5) * 90,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          radius: 26 + Math.random() * 48,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.45,
          alpha: 0.78 + Math.random() * 0.2,
        });
      }
    }
  }

  public updateMaskFromVideo(
    segmenter: ImageSegmenter | null,
    video: HTMLVideoElement,
    now: number,
    canvasWidth: number,
    canvasHeight: number,
    mirrorVideo: boolean,
    personMaskIndex: number
  ): void {
    if (!segmenter || video.readyState < 2) return;

    // Resize person offscreen canvas to match stage aspect ratio (capped for 60fps speed)
    const targetW = Math.min(canvasWidth, 720);
    const targetH = Math.max(1, Math.round((targetW * canvasHeight) / canvasWidth));
    if (this.personCanvas.width !== targetW || this.personCanvas.height !== targetH) {
      this.personCanvas.width = targetW;
      this.personCanvas.height = targetH;
    }

    segmenter.segmentForVideo(video, now, (result) => {
      const masks = result.confidenceMasks;
      if (!masks || masks.length === 0) return;
      const mask = masks[Math.min(personMaskIndex, masks.length - 1)];
      const mw = mask.width;
      const mh = mask.height;
      const floatData = mask.getAsFloat32Array();

      if (this.maskCanvas.width !== mw || this.maskCanvas.height !== mh) {
        this.maskCanvas.width = mw;
        this.maskCanvas.height = mh;
        this.maskImageData = null;
      }

      if (!this.maskImageData) {
        this.maskImageData = this.maskCtx.createImageData(mw, mh);
      }

      const pixels = this.maskImageData.data;
      const len = mw * mh;
      for (let i = 0; i < len; i++) {
        // Smooth threshold for clean silhouette edge
        const conf = floatData[i];
        const alpha =
          conf <= 0.35
            ? 0
            : conf >= 0.72
              ? 255
              : Math.round(((conf - 0.35) / 0.37) * 255);
        const p = i * 4;
        pixels[p] = 255;
        pixels[p + 1] = 255;
        pixels[p + 2] = 255;
        pixels[p + 3] = alpha;
      }

      this.maskCtx.putImageData(this.maskImageData, 0, 0);

      // Composite segmented user onto personCanvas using exact object-cover + mirror projection
      const pCtx = this.personCtx;
      const cw = this.personCanvas.width;
      const ch = this.personCanvas.height;
      const vw = video.videoWidth;
      const vh = video.videoHeight;

      pCtx.clearRect(0, 0, cw, ch);
      if (!vw || !vh) return;

      const videoAspect = vw / vh;
      const canvasAspect = cw / ch;
      let dw = cw;
      let dh = ch;
      let dx = 0;
      let dy = 0;
      if (videoAspect > canvasAspect) {
        dw = ch * videoAspect;
        dx = (cw - dw) / 2;
      } else {
        dh = cw / videoAspect;
        dy = (ch - dh) / 2;
      }

      pCtx.save();
      if (mirrorVideo) {
        pCtx.translate(cw, 0);
        pCtx.scale(-1, 1);
      }
      pCtx.drawImage(video, dx, dy, dw, dh);
      pCtx.globalCompositeOperation = 'destination-in';
      pCtx.drawImage(this.maskCanvas, dx, dy, dw, dh);
      pCtx.restore();

      this.hasValidMask = true;
    });
  }

  public renderClonesAndSmoke(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dt: number,
    clonesActive: boolean,
    cameraActive: boolean,
    video: HTMLVideoElement | null,
    mirrorVideo: boolean,
    sealCenter?: { x: number; y: number }
  ): void {
    if (clonesActive && !this.wasActive) {
      this.cloneStartTime = performance.now();
      this.triggerSmokeBurst(width, height, sealCenter);
    }
    this.wasActive = clonesActive;

    // Step smoke puffs even after clones dissipate
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.smokePuffs.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.94;
      s.vy *= 0.94;
      s.radius += 55 * dt;
    }

    if (clonesActive) {
      const elapsed = (performance.now() - this.cloneStartTime) / 1000;
      const popScale = Math.min(1, 0.65 + (elapsed / 0.22) * 0.35);

      const cloneSlots = [
        // Rear center clone
        { offsetX: 0, offsetY: -height * 0.08, scale: 0.78 * popScale, alpha: 0.88 },
        // Left clone
        { offsetX: -width * 0.25, offsetY: height * 0.04, scale: 0.86 * popScale, alpha: 0.94 },
        // Right clone
        { offsetX: width * 0.25, offsetY: height * 0.04, scale: 0.86 * popScale, alpha: 0.94 },
      ];

      if (cameraActive && this.hasValidMask) {
        // Draw 3 real segmented clones behind the user
        for (const slot of cloneSlots) {
          this.drawScaledPerson(
            ctx,
            this.personCanvas,
            width,
            height,
            slot.offsetX,
            slot.offsetY,
            slot.scale,
            slot.alpha
          );
        }
        // Draw original user cleanly in front of the 3 clones
        this.drawScaledPerson(ctx, this.personCanvas, width, height, 0, 0, 1, 1);
      } else if (cameraActive && video && video.readyState >= 2) {
        // Soft-vignette fallback if segmenter is still initializing
        for (const slot of cloneSlots) {
          this.drawVignetteVideoClone(
            ctx,
            video,
            width,
            height,
            mirrorVideo,
            slot.offsetX,
            slot.offsetY,
            slot.scale,
            slot.alpha * 0.8
          );
        }
      } else {
        // Cursor Sandbox silhouette clones preview when camera is off
        for (const slot of cloneSlots) {
          this.drawSandboxSilhouetteClone(
            ctx,
            width * 0.5 + slot.offsetX,
            height * 0.55 + slot.offsetY,
            slot.scale,
            slot.alpha * 0.72
          );
        }
        this.drawSandboxSilhouetteClone(ctx, width * 0.5, height * 0.57, 1.0, 0.95);
      }
    }

    // Render billowing Kage Bunshin smoke clouds on top
    if (this.smokePuffs.length > 0) {
      ctx.save();
      for (const s of this.smokePuffs) {
        const t = s.life / s.maxLife;
        const a = (1 - t) * s.alpha;
        const grad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.radius);
        grad.addColorStop(0, `rgba(248, 250, 252, ${a})`);
        grad.addColorStop(0.55, `rgba(203, 213, 225, ${a * 0.72})`);
        grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawScaledPerson(
    ctx: CanvasRenderingContext2D,
    source: HTMLCanvasElement,
    width: number,
    height: number,
    offsetX: number,
    offsetY: number,
    scale: number,
    alpha: number
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    const dw = width * scale;
    const dh = height * scale;
    const dx = (width - dw) * 0.5 + offsetX;
    const dy = height - dh + offsetY;
    ctx.drawImage(source, dx, dy, dw, dh);
    ctx.restore();
  }

  private drawVignetteVideoClone(
    ctx: CanvasRenderingContext2D,
    video: HTMLVideoElement,
    width: number,
    height: number,
    mirrorVideo: boolean,
    offsetX: number,
    offsetY: number,
    scale: number,
    alpha: number
  ): void {
    const cw = width * 0.42 * scale;
    const ch = height * 0.78 * scale;
    const cx = width * 0.5 + offsetX;
    const cy = height * 0.56 + offsetY;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw * 0.5, ch * 0.5, 0, 0, Math.PI * 2);
    ctx.clip();

    if (mirrorVideo) {
      ctx.translate(cx * 2, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, cx - cw * 0.5, cy - ch * 0.5, cw, ch);
    ctx.restore();
  }

  private drawSandboxSilhouetteClone(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    scale: number,
    alpha: number
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    // Subtle glowing chakra outline silhouette
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
    ctx.lineWidth = 2;

    // Head
    ctx.beginPath();
    ctx.arc(0, -68, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Shoulders & Torso
    ctx.beginPath();
    ctx.moveTo(-58, 95);
    ctx.quadraticCurveTo(-55, -24, -22, -32);
    ctx.lineTo(22, -32);
    ctx.quadraticCurveTo(55, -24, 58, 95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}
