// 2D canvas behind the WebGL scene: stars on clear nights, rain or snow outside.
export class SkyFX {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.kind = 'clear';
    this.night = 0;
    this.overcast = 0;
    this.stars = Array.from({ length: 140 }, () => ({
      x: Math.random(), y: Math.random() * 0.75, r: Math.random() * 1.2 + 0.3, p: Math.random() * 6.28,
    }));
    this.drops = Array.from({ length: 220 }, () => this.#drop(true));
    this.resize();
  }

  #drop(initial = false) {
    return { x: Math.random() * 1.2 - 0.1, y: initial ? Math.random() : -0.05 - Math.random() * 0.2, s: 0.6 + Math.random() * 0.6, w: Math.random() * 6.28 };
  }

  resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    this.w = innerWidth;
    this.h = innerHeight;
    this.c.width = this.w * dpr;
    this.c.height = this.h * dpr;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  set({ kind, night, overcast }) {
    this.kind = kind;
    this.night = night;
    this.overcast = overcast;
  }

  draw(t, dt) {
    const { g, w, h } = this;
    g.clearRect(0, 0, w, h);
    const starA = this.night * (1 - this.overcast) * 0.9;
    if (starA > 0.02) {
      for (const s of this.stars) {
        g.globalAlpha = starA * (0.55 + 0.45 * Math.sin(t * 1.3 + s.p));
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(s.x * w, s.y * h, s.r, 0, 6.283);
        g.fill();
      }
    }
    const rain = this.kind === 'rain' || this.kind === 'storm';
    const snow = this.kind === 'snow';
    if (rain || snow) {
      g.globalAlpha = 1;
      g.strokeStyle = this.night > 0.5 ? 'rgba(200,215,240,0.2)' : 'rgba(255,255,255,0.38)';
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 1;
      for (const d of this.drops) {
        if (rain) {
          d.y += dt * 1.6 * d.s;
          d.x -= dt * 0.12 * d.s;
          g.beginPath();
          g.moveTo(d.x * w, d.y * h);
          g.lineTo(d.x * w + 3 * d.s, d.y * h - 18 * d.s);
          g.stroke();
        } else {
          d.y += dt * 0.08 * d.s;
          d.w += dt;
          const x = d.x * w + Math.sin(d.w) * 8;
          g.beginPath();
          g.arc(x, d.y * h, 1.2 + d.s * 1.4, 0, 6.283);
          g.fill();
        }
        if (d.y > 1.05) Object.assign(d, this.#drop());
      }
    }
    if (this.kind === 'storm' && Math.random() < dt * 0.15) {
      g.globalAlpha = 0.25;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
    }
    g.globalAlpha = 1;
  }
}
