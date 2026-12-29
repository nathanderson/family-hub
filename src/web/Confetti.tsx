import { useEffect, useRef } from 'react';
import { isGone, letGo, placeOf, withMore, type Burst, type Piece } from './confetti.ts';

const COLORS = ['coral', 'lime', 'green', 'teal', 'violet', 'pink', 'sun', 'rain'];

function draw(context: CanvasRenderingContext2D, pieces: Piece[], colors: string[], now: number) {
  const { width, height } = context.canvas;
  context.resetTransform();
  context.clearRect(0, 0, width, height);
  for (const piece of pieces) {
    if (now < piece.start) continue;
    const { x, y, angle, flip, opacity } = placeOf(piece, now, { width, height });
    if (y > height + piece.height) continue;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    context.setTransform(cos, sin, -sin * flip, cos * flip, x, y);
    context.globalAlpha = opacity;
    context.fillStyle = colors[piece.color % colors.length]!;
    if (piece.isRound) {
      context.beginPath();
      context.arc(0, 0, piece.width / 2, 0, 2 * Math.PI);
      context.fill();
    } else {
      context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
    }
  }
}

/**
 * Lets go of a burst, and of another each time it is given a new one. React does not catch errors
 * in animation frames, so this ends without confetti after any.
 */
export function Confetti({ burst }: { burst: Burst }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const falling = useRef<Piece[]>([]);
  useEffect(() => {
    let request = 0;
    try {
      const context = canvas.current!.getContext('2d');
      if (!context) return;
      canvas.current!.width = window.innerWidth;
      canvas.current!.height = window.innerHeight;
      const style = getComputedStyle(document.documentElement);
      const colors = COLORS.map((name) => style.getPropertyValue(`--${name}`));
      falling.current = withMore(falling.current, letGo(burst, performance.now()));
      const next = () => {
        try {
          const now = performance.now();
          falling.current = falling.current.filter((piece) => !isGone(piece, now));
          draw(context, falling.current, colors, now);
          if (falling.current.length > 0) request = requestAnimationFrame(next);
        } catch {
          if (canvas.current) canvas.current.hidden = true;
        }
      };
      next();
    } catch {
      // The dog performs without it.
    }
    return () => cancelAnimationFrame(request);
  }, [burst]);
  return <canvas ref={canvas} />;
}
