import React, { useEffect, useRef } from 'react';

interface RepeatButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  /** Called immediately on press AND repeatedly while held down. */
  onStep: () => void;
  /** Optional callback fired once when a press/hold ends (useful to flush batched updates). */
  onRelease?: () => void;
  /** Initial delay before auto-repeat begins (ms). */
  initialDelay?: number;
  /** Base repeat interval (ms). */
  interval?: number;
}

/**
 * Mobile & PC friendly button that triggers once on tap, and smoothly
 * auto-repeats when pressed and held (accelerating gently after 1.3s).
 */
export const RepeatButton: React.FC<RepeatButtonProps> = ({
  onStep,
  onRelease,
  initialDelay = 340,
  interval = 105,
  disabled,
  children,
  className = '',
  ...rest
}) => {
  const onStepRef = useRef(onStep);
  const onReleaseRef = useRef(onRelease);
  const delayRef = useRef<number | null>(null);
  const repeatRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const startedAtRef = useRef(0);

  useEffect(() => {
    onStepRef.current = onStep;
    onReleaseRef.current = onRelease;
  }, [onStep, onRelease]);

  const clearTimers = () => {
    if (delayRef.current !== null) {
      window.clearTimeout(delayRef.current);
      delayRef.current = null;
    }
    if (repeatRef.current !== null) {
      window.clearTimeout(repeatRef.current);
      repeatRef.current = null;
    }
  };

  const stopHold = () => {
    clearTimers();
    if (activeRef.current) {
      activeRef.current = false;
      onReleaseRef.current?.();
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  const scheduleNextRepeat = () => {
    const heldMs = Date.now() - startedAtRef.current;
    const nextInterval =
      heldMs > 1800 ? 55 : heldMs > 950 ? 75 : interval;
    repeatRef.current = window.setTimeout(() => {
      if (!activeRef.current) return;
      onStepRef.current();
      scheduleNextRepeat();
    }, nextInterval);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture isn't supported
    }
    activeRef.current = true;
    startedAtRef.current = Date.now();
    onStepRef.current();
    clearTimers();
    delayRef.current = window.setTimeout(() => {
      if (!activeRef.current) return;
      onStepRef.current();
      scheduleNextRepeat();
    }, initialDelay);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerUp={stopHold}
      onPointerCancel={stopHold}
      onLostPointerCapture={stopHold}
      onContextMenu={(e) => e.preventDefault()}
      className={`select-none touch-none ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
