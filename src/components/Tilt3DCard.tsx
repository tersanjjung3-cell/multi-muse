import { useRef } from 'react';
import type { DragEvent, MouseEventHandler, ReactNode } from 'react';
import type { SfxKind } from '../audio/sound-engine';

interface Tilt3DCardProps {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  intensity?: number;
  liftPx?: number;
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLDivElement>;
  draggable?: boolean;
  onDragStart?: (e: DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: DragEvent<HTMLDivElement>) => void;
  dataSfx?: SfxKind;
  swipeSfx?: boolean;
  title?: string;
}

/**
 * Interactive 3D perspective card with cursor-tracking tilt and specular glare.
 * Mutates CSS custom properties directly on the DOM node for 60fps pointer tracking.
 */
export function Tilt3DCard({
  children,
  className = '',
  style,
  intensity = 7.5,
  liftPx = 6,
  disabled = false,
  onClick,
  draggable,
  onDragStart,
  onDragEnd,
  dataSfx,
  swipeSfx = false,
  title,
}: Tilt3DCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    const rotY = (px - 0.5) * intensity * 2;
    const rotX = -(py - 0.5) * intensity * 2;

    el.style.setProperty('--rx', `${rotX.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${rotY.toFixed(2)}deg`);
    el.style.setProperty('--tz', `${liftPx}px`);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  };

  const resetTilt = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--tz', '0px');
  };

  return (
    <div
      ref={cardRef}
      title={title}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      onClick={onClick}
      data-sfx={dataSfx}
      data-sfx-swipe={swipeSfx ? 'true' : undefined}
      className={`card-3d ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}
