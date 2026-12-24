import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { Sparkles, ChevronRight, ChevronLeft, X } from 'lucide-react';
import type { TutorialStep } from '../hooks/useTutorial';
import { PixelHeroAvatar } from './PixelArt';

interface TutorialOverlayProps {
  isOpen: boolean;
  step: TutorialStep;
  stepIndex: number;
  totalSteps: number;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function getScrollParent(el: HTMLElement): HTMLElement | Window {
  let parent = el.parentElement;
  while (parent && parent !== document.body) {
    const style = window.getComputedStyle(parent);
    const overflowY = style.overflowY;
    if (
      overflowY === 'auto' ||
      overflowY === 'scroll' ||
      overflowY === 'hidden'
    ) {
      if (parent.scrollHeight > parent.clientHeight) {
        return parent;
      }
    }
    parent = parent.parentElement;
  }
  return window;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  isOpen,
  step,
  stepIndex,
  totalSteps,
  onNext,
  onPrev,
  onSkip,
}) => {
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const placeAtTop =
    step.dialogPosition === 'top'
      ? true
      : step.dialogPosition === 'bottom'
        ? false
        : step.openLoggerModal
          ? true
          : rect
            ? rect.top > window.innerHeight * 0.48
            : false;

  // Lock user scrolling across html, body, and scrollable containers while tutorial is open
  useEffect(() => {
    if (!isOpen) return;

    const htmlEl = document.documentElement;
    const bodyEl = document.body;

    const prevHtmlOverflow = htmlEl.style.overflow;
    const prevBodyOverflow = bodyEl.style.overflow;
    const prevBodyOverscroll = bodyEl.style.overscrollBehavior;

    htmlEl.style.overflow = 'hidden';
    bodyEl.style.overflow = 'hidden';
    bodyEl.style.overscrollBehavior = 'none';

    const scrollableEls: {
      el: HTMLElement;
      prevOverflowY: string;
      prevOverscrollY: string;
    }[] = [];

    document.querySelectorAll<HTMLElement>('*').forEach((node) => {
      const style = window.getComputedStyle(node);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        scrollableEls.push({
          el: node,
          prevOverflowY: node.style.overflowY,
          prevOverscrollY: node.style.overscrollBehaviorY,
        });
        node.style.overflowY = 'hidden';
        node.style.overscrollBehaviorY = 'none';
      }
    });

    const preventUserScroll = (event: Event) => {
      const targetNode = event.target as Node | null;
      if (targetNode && dialogRef.current?.contains(targetNode)) {
        return;
      }
      event.preventDefault();
    };

    window.addEventListener('wheel', preventUserScroll, { passive: false });
    window.addEventListener('touchmove', preventUserScroll, { passive: false });

    return () => {
      htmlEl.style.overflow = prevHtmlOverflow;
      bodyEl.style.overflow = prevBodyOverflow;
      bodyEl.style.overscrollBehavior = prevBodyOverscroll;

      scrollableEls.forEach(({ el, prevOverflowY, prevOverscrollY }) => {
        el.style.overflowY = prevOverflowY;
        el.style.overscrollBehaviorY = prevOverscrollY;
      });

      window.removeEventListener('wheel', preventUserScroll);
      window.removeEventListener('touchmove', preventUserScroll);
    };
  }, [isOpen]);

  // Lift only the specific spotlighted target above dim panels;
  // disable pointer events on the element itself when not interactable.
  useEffect(() => {
    if (!isOpen || !step.targetSelector) return;

    let cancelled = false;
    let appliedEl: HTMLElement | null = null;
    let prevPosition = '';
    let prevZIndex = '';
    let prevPointerEvents = '';

    const liftTarget = () => {
      if (cancelled || !step.targetSelector) return;
      const el = document.querySelector(step.targetSelector) as HTMLElement | null;
      if (!el) return;

      appliedEl = el;
      prevPosition = el.style.position;
      prevZIndex = el.style.zIndex;
      prevPointerEvents = el.style.pointerEvents;

      // Only lift into the 9992 layer when the user needs to interact with the target.
      // Tall display panels (like hero-appearance / rivals-form) stay under the 9991
      // backdrop cutout so they can never overlap the nav bar or Guild Guide dialog.
      if (step.allowTargetInteraction) {
        if (window.getComputedStyle(el).position === 'static') {
          el.style.position = 'relative';
        }
        el.style.zIndex = '9992';
      } else {
        el.style.pointerEvents = 'none';
      }
    };

    const delay = step.openLoggerModal ? 160 : 90;
    const timer = window.setTimeout(liftTarget, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (appliedEl) {
        appliedEl.style.position = prevPosition;
        appliedEl.style.zIndex = prevZIndex;
        appliedEl.style.pointerEvents = prevPointerEvents;
      }
    };
  }, [isOpen, step]);

  useEffect(() => {
    if (!isOpen) return;

    if (!step.targetSelector) {
      setRect(null);
      return;
    }

    let cancelled = false;

    const updateRectOnly = () => {
      if (cancelled || !step.targetSelector) return;
      const el = document.querySelector(step.targetSelector) as HTMLElement | null;
      if (!el) {
        setRect(null);
        return;
      }

      const bounds = el.getBoundingClientRect();
      const pad = 6;
      const dialogHeight = dialogRef.current?.getBoundingClientRect().height ?? 210;
      const navReserve = step.openLoggerModal ? 16 : 92;
      const isFixedTarget =
        window.getComputedStyle(el).position === 'fixed' ||
        Boolean(el.closest('nav.fixed'));

      let top = Math.max(8, bounds.top - pad);
      let bottom = bounds.bottom + pad;

      if (!isFixedTarget) {
        const minTop = placeAtTop ? dialogHeight + 20 : 12;
        const maxBottom =
          window.innerHeight - (placeAtTop ? navReserve : dialogHeight + 28);
        top = Math.max(minTop, bounds.top - pad);
        bottom = Math.min(maxBottom, bounds.bottom + pad);
      }

      const height = Math.max(0, bottom - top);
      setRect({
        top,
        left: Math.max(8, bounds.left - pad),
        width: Math.min(window.innerWidth - 16, bounds.width + pad * 2),
        height,
      });
    };

    const alignAndMeasure = () => {
      if (cancelled || !step.targetSelector) return;
      const el = document.querySelector(step.targetSelector) as HTMLElement | null;
      if (!el) {
        setRect(null);
        return;
      }

      const isFixedTarget =
        window.getComputedStyle(el).position === 'fixed' ||
        Boolean(el.closest('nav.fixed'));

      if (!isFixedTarget) {
        const dialogHeight = dialogRef.current?.getBoundingClientRect().height ?? 210;
        const bottomNavHeight = step.openLoggerModal ? 16 : 88;
        const safeTop = placeAtTop ? dialogHeight + 24 : 16;
        const safeBottom = placeAtTop
          ? window.innerHeight - bottomNavHeight
          : window.innerHeight - dialogHeight - 24;

        const bounds = el.getBoundingClientRect();
        const scrollParent = getScrollParent(el);

        let deltaY = 0;
        if (bounds.top < safeTop) {
          deltaY = bounds.top - safeTop;
        } else if (bounds.bottom > safeBottom) {
          deltaY = Math.min(bounds.bottom - safeBottom, bounds.top - safeTop);
        }

        if (Math.abs(deltaY) > 2) {
          if (scrollParent instanceof HTMLElement) {
            const prevOverflow = scrollParent.style.overflowY;
            scrollParent.style.overflowY = 'auto';
            scrollParent.scrollTop = Math.max(0, scrollParent.scrollTop + deltaY);
            scrollParent.style.overflowY = prevOverflow || 'hidden';
          } else {
            scrollParent.scrollTo({
              top: Math.max(0, scrollParent.scrollY + deltaY),
              behavior: 'auto',
            });
          }
        }
      }

      updateRectOnly();
    };

    const delay = step.openLoggerModal ? 160 : 90;
    const timer = window.setTimeout(alignAndMeasure, delay);
    window.addEventListener('resize', updateRectOnly);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('resize', updateRectOnly);
    };
  }, [isOpen, step, placeAtTop]);

  // Allow interaction & advance only on steps explicitly marked allowTargetInteraction
  useEffect(() => {
    if (!isOpen) return;

    const handleCaptureEvent = (event: Event) => {
      const targetNode = event.target as Node | null;
      if (!targetNode) return;

      if (dialogRef.current?.contains(targetNode)) {
        return;
      }

      if (step.allowTargetInteraction && step.targetSelector) {
        const allowedEl = document.querySelector(step.targetSelector) as HTMLElement | null;
        if (allowedEl && allowedEl.contains(targetNode)) {
          if (event.type === 'click' && step.advanceOnTargetTap) {
            window.setTimeout(() => {
              onNext();
            }, 60);
          }
          return;
        }
      }

      event.preventDefault();
      event.stopPropagation();
    };

    document.addEventListener('pointerdown', handleCaptureEvent, true);
    document.addEventListener('click', handleCaptureEvent, true);

    return () => {
      document.removeEventListener('pointerdown', handleCaptureEvent, true);
      document.removeEventListener('click', handleCaptureEvent, true);
    };
  }, [isOpen, step, onNext]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isLast = stepIndex === totalSteps - 1;
  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 480;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  return ReactDOM.createPortal(
    <div className="pointer-events-none fixed inset-0" style={{ zIndex: 9990 }}>
      {/* Full-screen blocker only when no spotlight rect is active */}
      {!rect && (
        <div
          className="pointer-events-auto fixed inset-0 bg-[#05040e]/80"
          style={{ zIndex: 9991 }}
        />
      )}

      {/* Four-panel dark backdrop around the clear spotlight cutout */}
      {rect && (
        <>
          <div
            className="pointer-events-auto fixed left-0 right-0 top-0 bg-[#05040e]/80"
            style={{ zIndex: 9991, height: Math.max(0, rect.top) }}
          />
          <div
            className="pointer-events-auto fixed bottom-0 left-0 right-0 bg-[#05040e]/80"
            style={{ zIndex: 9991, top: Math.min(vh, rect.top + rect.height) }}
          />
          <div
            className="pointer-events-auto fixed left-0 bg-[#05040e]/80"
            style={{
              zIndex: 9991,
              top: rect.top,
              height: rect.height,
              width: Math.max(0, rect.left),
            }}
          />
          <div
            className="pointer-events-auto fixed right-0 bg-[#05040e]/80"
            style={{
              zIndex: 9991,
              top: rect.top,
              height: rect.height,
              left: Math.min(vw, rect.left + rect.width),
            }}
          />
        </>
      )}

      {/* Clear Spotlight Border Frame above lifted target */}
      {rect && (
        <div
          className="pointer-events-none fixed border-[3px] border-amber-300 transition-all duration-200"
          style={{
            zIndex: 9993,
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: '0 0 16px rgba(251, 191, 36, 0.7)',
          }}
        />
      )}

      {/* Guild Guide Dialog Box */}
      <div
        ref={dialogRef}
        className={`pointer-events-auto fixed left-0 right-0 mx-auto max-w-md px-4 ${
          placeAtTop ? 'top-3' : 'bottom-24'
        }`}
        style={{
          zIndex: 9995,
          transform: 'translateZ(0)',
          ...(placeAtTop
            ? { paddingTop: 'env(safe-area-inset-top)' }
            : { paddingBottom: 'env(safe-area-inset-bottom)' }),
        }}
      >
        <div className="rpg-window p-3.5 text-slate-100">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span className="font-pixel-title text-[9px] text-amber-300">
                GUILD GUIDE • {stepIndex + 1}/{totalSteps}
              </span>
            </div>

            <button
              type="button"
              onClick={onSkip}
              aria-label="Close tutorial"
              className="border border-slate-500 bg-slate-900 px-2 py-0.5 font-pixel-title text-[8px] text-slate-300 hover:text-white"
            >
              SKIP <X className="inline h-3 w-3" />
            </button>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-amber-300/70 bg-slate-950">
              <PixelHeroAvatar
                avatarClass="mage"
                avatarColor="amethyst"
                bodyType="male"
                skinTone="warm_fair"
                hairStyle="hooded"
                className="h-9 w-9 animate-pixel-bob"
              />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-pixel-title text-[10px] text-amber-200">
                {step.title}
              </h3>
              <p className="mt-1 text-[17px] leading-tight text-slate-100">
                {step.body}
              </p>
            </div>
          </div>

          {/* Compact Step Progress Bar */}
          <div className="mt-3">
            <div className="h-2 w-full border border-slate-600 bg-slate-950 p-[1px]">
              <div
                className="h-full bg-amber-400 transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Dedicated Back / Next Action Row */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            {stepIndex > 0 ? (
              <button
                type="button"
                onClick={onPrev}
                className="flex shrink-0 items-center gap-1 border-2 border-slate-500 bg-slate-900 px-2.5 py-1.5 font-pixel-title text-[9px] text-slate-200 hover:border-slate-300"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>BACK</span>
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={onNext}
              className="rpg-btn-gold flex shrink-0 items-center gap-1 px-3 py-1.5 text-[9px]"
            >
              <span>{isLast ? 'BEGIN QUEST' : 'NEXT'}</span>
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};