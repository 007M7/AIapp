/**
 * Pure iOS-style left-edge swipe-right back recognizer + reusable DOM binder.
 * Keeps vertical scrolling and bubble long-press completely unaffected.
 */

export function createEdgeSwipeRecognizer({
  edgeWidth = 28,
  lockDx = 12,
  slopeRatio = 1.4,
  thresholdRatio = 0.28,
  minCommitDx = 68,
  velocityThreshold = 0.45,
} = {}) {
  let state = 'idle'; // 'idle' | 'tracking' | 'engaged' | 'aborted'
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastTime = 0;
  let width = 0;
  let vx = 0;

  function reset() {
    state = 'idle';
    startX = 0;
    startY = 0;
    lastX = 0;
    lastTime = 0;
    width = 0;
    vx = 0;
  }

  function start({ x, y, time = 0, width: w = 0 } = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || w <= 0) {
      reset();
      return false;
    }
    if (x < 0 || x > edgeWidth) {
      reset();
      return false;
    }
    state = 'tracking';
    startX = x;
    startY = y;
    lastX = x;
    lastTime = time;
    width = w;
    vx = 0;
    return true;
  }

  function move({ x, y, time = lastTime } = {}) {
    if (state === 'idle' || state === 'aborted') {
      return { state, dx: 0, progress: 0 };
    }
    const dx = x - startX;
    const dy = y - startY;

    if (state === 'tracking') {
      if ((Math.abs(dy) >= 10 && Math.abs(dy) >= Math.abs(dx)) || dx < -8) {
        state = 'aborted';
        return { state: 'aborted', dx: 0, progress: 0 };
      }
      if (dx >= lockDx && dx >= Math.abs(dy) * slopeRatio) {
        state = 'engaged';
      } else {
        return { state: 'tracking', dx: 0, progress: 0 };
      }
    }

    const clampedDx = Math.max(0, dx);
    const dt = time - lastTime;
    if (dt > 0) {
      const instV = (x - lastX) / dt;
      vx = vx === 0 ? instV : vx * 0.4 + instV * 0.6;
      lastX = x;
      lastTime = time;
    }
    return {
      state: 'engaged',
      dx: clampedDx,
      progress: Math.min(1, clampedDx / Math.max(1, width)),
    };
  }

  function end({ x = lastX, time = lastTime } = {}) {
    if (state !== 'engaged') {
      reset();
      return { committed: false, engaged: false, dx: 0, vx: 0 };
    }
    const dx = Math.max(0, x - startX);
    const dt = time - lastTime;
    let finalV = vx;
    if (dt > 0 && x !== lastX) {
      finalV = (x - lastX) / dt;
    }
    const distanceTarget = Math.max(minCommitDx, width * thresholdRatio);
    const committed = dx >= distanceTarget || (dx >= 36 && finalV >= velocityThreshold);
    reset();
    return { committed, engaged: true, dx, vx: finalV };
  }

  function cancel() {
    reset();
  }

  return {
    start,
    move,
    end,
    cancel,
    getState: () => state,
  };
}

export function attachEdgeSwipeBack(
  container,
  {
    canStart = () => true,
    getTarget = () => container,
    onEngage = null,
    onCommit = () => {},
    onCancel = null,
    edgeWidth = 28,
  } = {},
) {
  if (!container || typeof container.addEventListener !== 'function') {
    return () => {};
  }
  const recognizer = createEdgeSwipeRecognizer({ edgeWidth });
  const reduceMotion = () =>
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  let activeId = null;
  let activeTarget = null;
  let engagedNotified = false;
  let savedStyles = null;
  let finishTimer = null;

  function clearFinishTimer() {
    if (finishTimer !== null) {
      clearTimeout(finishTimer);
      finishTimer = null;
    }
  }

  function captureStyles(el) {
    if (!el) return null;
    return {
      transform: el.style.transform,
      transition: el.style.transition,
      boxShadow: el.style.boxShadow,
      willChange: el.style.willChange,
    };
  }

  function restoreStyles(el, saved) {
    if (!el || !saved) return;
    el.style.transform = saved.transform;
    el.style.transition = saved.transition;
    el.style.boxShadow = saved.boxShadow;
    el.style.willChange = saved.willChange;
  }

  function cleanupGesture() {
    activeId = null;
    activeTarget = null;
    engagedNotified = false;
    savedStyles = null;
  }

  function findTouch(list, id) {
    if (!list) return null;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].identifier === id) return list[i];
    }
    return null;
  }

  function onTouchStart(e) {
    if (activeId !== null || !e.touches || e.touches.length !== 1) return;
    if (!canStart(e)) return;
    const t = e.touches[0];
    const width = container.getBoundingClientRect?.().width || container.clientWidth || window.innerWidth || 0;
    const rectLeft = container.getBoundingClientRect?.().left || 0;
    const localX = t.clientX - rectLeft;
    if (!recognizer.start({ x: localX, y: t.clientY, time: e.timeStamp || performance.now(), width })) {
      return;
    }
    clearFinishTimer();
    activeId = t.identifier;
    activeTarget = getTarget() || null;
    engagedNotified = false;
    savedStyles = null;
  }

  function onTouchMove(e) {
    if (activeId === null) return;
    const t = findTouch(e.touches, activeId);
    if (!t) return;
    const rectLeft = container.getBoundingClientRect?.().left || 0;
    const res = recognizer.move({ x: t.clientX - rectLeft, y: t.clientY, time: e.timeStamp || performance.now() });
    if (res.state === 'aborted') {
      cleanupGesture();
      return;
    }
    if (res.state !== 'engaged') return;
    if (e.cancelable) e.preventDefault();
    if (!engagedNotified) {
      engagedNotified = true;
      savedStyles = captureStyles(activeTarget);
      if (activeTarget) {
        activeTarget.style.transition = 'none';
        activeTarget.style.willChange = 'transform';
        activeTarget.style.boxShadow = '-10px 0 28px rgba(15, 35, 68, 0.14)';
      }
      onEngage?.();
    }
    if (activeTarget) {
      activeTarget.style.transform = `translate3d(${res.dx}px, 0, 0)`;
    }
  }

  function finishGesture(committed) {
    const el = activeTarget;
    const saved = savedStyles;
    cleanupGesture();

    if (!el || reduceMotion()) {
      if (el && saved) restoreStyles(el, saved);
      if (committed) onCommit();
      else onCancel?.();
      return;
    }

    el.style.transition = 'transform 180ms cubic-bezier(.2, .8, .2, 1)';
    el.style.transform = committed ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)';
    finishTimer = setTimeout(() => {
      finishTimer = null;
      restoreStyles(el, saved);
      if (committed) onCommit();
      else onCancel?.();
    }, 185);
  }

  function onTouchEnd(e) {
    if (activeId === null) return;
    const t = findTouch(e.changedTouches, activeId);
    if (!t) return;
    const rectLeft = container.getBoundingClientRect?.().left || 0;
    const res = recognizer.end({ x: t.clientX - rectLeft, time: e.timeStamp || performance.now() });
    if (!res.engaged) {
      cleanupGesture();
      return;
    }
    finishGesture(res.committed);
  }

  function onTouchCancel() {
    if (activeId === null) return;
    const wasEngaged = recognizer.getState() === 'engaged';
    recognizer.cancel();
    if (wasEngaged) finishGesture(false);
    else cleanupGesture();
  }

  container.addEventListener('touchstart', onTouchStart, { passive: true });
  container.addEventListener('touchmove', onTouchMove, { passive: false });
  container.addEventListener('touchend', onTouchEnd, { passive: true });
  container.addEventListener('touchcancel', onTouchCancel, { passive: true });

  return () => {
    clearFinishTimer();
    recognizer.cancel();
    if (activeTarget && savedStyles) restoreStyles(activeTarget, savedStyles);
    cleanupGesture();
    container.removeEventListener('touchstart', onTouchStart);
    container.removeEventListener('touchmove', onTouchMove);
    container.removeEventListener('touchend', onTouchEnd);
    container.removeEventListener('touchcancel', onTouchCancel);
  };
}
