'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { gsap, useGSAP } from '@/lib/gsap';

type MotionState = { reduced: boolean; systemReduced: boolean; ready: boolean; toggle: () => void };
const MotionContext = createContext<MotionState>({
  reduced: true,
  systemReduced: false,
  ready: false,
  toggle: () => {},
});
export const useMotion = () => useContext(MotionContext);

const storageKey = 'arai-motion';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const preferenceListeners = new Set<() => void>();
// localStorage を使えない環境でも、開いている間は切り替えを保つための控え。
let memoryPreference = false;

function subscribeSystemMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function readPreference() {
  try {
    return localStorage.getItem(storageKey) === 'reduced';
  } catch {
    return memoryPreference;
  }
}

function subscribePreference(onChange: () => void) {
  preferenceListeners.add(onChange);
  window.addEventListener('storage', onChange);
  return () => {
    preferenceListeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}

function writePreference(reduced: boolean) {
  memoryPreference = reduced;
  try {
    localStorage.setItem(storageKey, reduced ? 'reduced' : 'full');
  } catch {
    // 保存できなくても、控えの値でこの画面の中では切り替えを反映する。
  }
  preferenceListeners.forEach((listener) => listener());
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  // サーバーで書き出したHTMLとハイドレーション直後は「動きなし」で描画し、次の描画の機会に切り替える。
  // ハイドレーションと同じ処理の中で再描画すると、読み込み直後の処理が長くなるため分けている。
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const systemReduced = useSyncExternalStore(
    subscribeSystemMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );
  const preference = useSyncExternalStore(subscribePreference, readPreference, () => false);
  const reduced = !ready || systemReduced || preference;

  useGSAP(
    () => {
      if (reduced) return;
      const elements = gsap.utils.toArray<HTMLElement>('[data-reveal]', root.current);
      const cleanups: Array<() => void> = [];
      elements.forEach((element) => {
        // 途中で動きをONにしたとき、すでに読んでいる範囲は表示したままにする。
        if (window.scrollY > 40 && element.getBoundingClientRect().top < window.innerHeight * 0.82)
          return;
        const offset = element.dataset.reveal === 'fade' ? 0 : 64;
        const reveal = gsap.fromTo(
          element,
          { y: offset, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: element, start: 'top 82%', once: true },
          },
        );
        // opacity で隠すため読み上げの対象には残る。キーボードでフォーカスが入ったらすぐに表示する。
        const showOnFocus = () => {
          reveal.progress(1);
        };
        element.addEventListener('focusin', showOnFocus);
        cleanups.push(() => element.removeEventListener('focusin', showOnFocus));
      });
      return () => cleanups.forEach((cleanup) => cleanup());
    },
    { scope: root, dependencies: [reduced], revertOnUpdate: true },
  );

  function toggle() {
    if (systemReduced) return;
    writePreference(!preference);
  }

  return (
    <MotionContext.Provider value={{ reduced, systemReduced, ready, toggle }}>
      <div
        className={`site-shell${reduced ? ' is-reduced' : ''}`}
        ref={root}
        data-motion={reduced ? 'reduced' : 'full'}
      >
        {children}
      </div>
    </MotionContext.Provider>
  );
}
