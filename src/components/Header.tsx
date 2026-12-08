'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useMotion } from './MotionProvider';

export function Header() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const motion = useMotion();
  useLayoutEffect(() => {
    const element = header.current;
    if (!element) return;
    const update = () =>
      document.documentElement.style.setProperty(
        '--header-height',
        `${element.getBoundingClientRect().height}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    const initialHash = location.hash;
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };
    const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    inputs.forEach((type) => window.addEventListener(type, cancel, { passive: true }));
    const alignInitialHash = async () => {
      await document.fonts.ready;
      requestAnimationFrame(() => {
        if (cancelled || !initialHash || location.hash !== initialHash) return;
        try {
          document
            .getElementById(decodeURIComponent(initialHash.slice(1)))
            ?.scrollIntoView({ block: 'start', behavior: 'instant' });
        } catch {
          /* 不正なフラグメントは移動先が無いので何もしない。 */
        }
      });
    };
    if (document.readyState === 'complete') void alignInitialHash();
    else window.addEventListener('load', alignInitialHash, { once: true });
    return () => {
      cancelled = true;
      observer.disconnect();
      inputs.forEach((type) => window.removeEventListener(type, cancel));
      window.removeEventListener('load', alignInitialHash);
      document.documentElement.style.removeProperty('--header-height');
    };
  }, []);
  return (
    <header
      ref={header}
      className={`site-header${open ? ' is-open' : ''}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <a className="wordmark" href="#top" aria-label="ARAI 新井一充 — ページの先頭へ">
        <span className="wordmark__symbol" aria-hidden="true" />
        <span className="wordmark__text">ARAI</span>
      </a>
      <div className="site-header__controls">
        <button
          className="motion-toggle"
          type="button"
          onClick={motion.toggle}
          aria-pressed={motion.reduced}
          disabled={motion.systemReduced}
          data-motion-toggle
        >
          <span className="motion-toggle__dot" aria-hidden="true" />
          {motion.systemReduced ? '動き：OS設定で停止' : motion.reduced ? '動き：OFF' : '動き：ON'}
          <span className="visually-hidden">。動きを減らす設定</span>
        </button>
        <button
          className="menu-toggle"
          type="button"
          ref={trigger}
          aria-expanded={open}
          aria-controls="site-navigation"
          onClick={() => setOpen((value) => !value)}
          data-menu-toggle
        >
          {open ? '閉じる −' : 'メニュー ＋'}
        </button>
      </div>
      <nav className="site-nav" id="site-navigation" aria-label="メインナビゲーション">
        <a className="site-nav__link" href="#work" onClick={() => setOpen(false)}>
          Work<span className="visually-hidden">制作実績</span>
        </a>
        <a className="site-nav__link" href="#playground" onClick={() => setOpen(false)}>
          Play<span className="visually-hidden">触れる実装デモ</span>
        </a>
        <a className="site-nav__link" href="#about" onClick={() => setOpen(false)}>
          About me<span className="visually-hidden">プロフィール・経歴</span>
        </a>
      </nav>
    </header>
  );
}
