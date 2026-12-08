'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from '@/lib/gsap';
import { Artwork } from './Artwork';
import { useMotion } from './MotionProvider';
import { MotionFilm } from './MotionFilm';

type Size = 'wide' | 'middle' | 'narrow';
const labels: Record<Size, string> = { wide: '広い', middle: '中間', narrow: '狭い' };
export function Playground() {
  const [size, setSize] = useState<Size>('wide');
  const [longCopy, setLongCopy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { reduced } = useMotion();
  const tween = useRef<gsap.core.Tween | null>(null);
  const frame = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      tween.current?.kill();
    },
    [],
  );
  useEffect(() => {
    if (reduced) {
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
        frame.current = null;
      }
      tween.current?.kill();
      gsap.set(stage.current, { clearProps: 'width,height' });
      if (stage.current) delete stage.current.dataset.transitioning;
    }
  }, [reduced]);

  function changeSize(next: Size) {
    const element = stage.current;
    if (!element || next === size) return;
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    tween.current?.kill();
    gsap.set(element, { clearProps: 'width' });
    const before = element.getBoundingClientRect().width;
    element.dataset.transitioning = 'true';
    setSize(next);
    setMenuOpen(false);
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      if (reduced) {
        delete element.dataset.transitioning;
        return;
      }
      const after = element.getBoundingClientRect().width;
      tween.current = gsap.fromTo(
        element,
        { width: before },
        {
          width: after,
          duration: 0.7,
          ease: 'power3.inOut',
          clearProps: 'width',
          onComplete: () => {
            delete element.dataset.transitioning;
          },
        },
      );
    });
  }

  return (
    <section className="playground l-section" id="playground" aria-labelledby="playground-title">
      <div className="section-heading" data-reveal>
        <div className="section-heading__title">
          <span className="section-heading__eyebrow">02 / THE DETAILS</span>
          <h2 className="section-heading__text" id="playground-title">
            Made to adapt<span className="section-heading__period">.</span>
          </h2>
        </div>
        <p className="section-heading__description">
          小さな変化にも、
          <br className="section-heading__break" />
          理由のある実装を。
        </p>
      </div>
      <div className="playground__intro" data-reveal="fade">
        <p className="playground__description">
          画面が狭くなっても、文章が長くなっても。
          <br className="playground__break" />
          同じHTMLが、内容に合わせて姿を変えます。
        </p>
        <span className="playground__label">実案件ではない、オリジナルの技術デモ</span>
      </div>
      <div className="playground__toolbar">
        <div className="size-selector" role="group" aria-label="デモの画面幅">
          {(['wide', 'middle', 'narrow'] as const).map((value) => (
            <button
              className={`size-selector__button${size === value ? ' is-selected' : ''}`}
              type="button"
              key={value}
              aria-pressed={size === value}
              onClick={() => changeSize(value)}
              data-demo-size={value}
            >
              {labels[value]}
              <span className="size-selector__icon" aria-hidden="true">
                {value === 'wide' ? '▭' : value === 'middle' ? '□' : '▯'}
              </span>
            </button>
          ))}
        </div>
        <button
          className="copy-toggle"
          type="button"
          onClick={() => setLongCopy((value) => !value)}
          aria-pressed={longCopy}
          data-copy-toggle
        >
          <span className="copy-toggle__indicator" aria-hidden="true" />
          文章を長くする
        </button>
      </div>
      <div className="playground__canvas">
        <div className={`demo-stage is-${size}`} ref={stage} data-demo-stage>
          <div className="demo-site">
            <div className="demo-site__header">
              <span className="demo-site__brand">mono /</span>
              <span className="demo-site__edition">A STUDY IN RESPONSIVE DESIGN</span>
              <button
                className="demo-site__menu-toggle"
                type="button"
                ref={toggle}
                aria-expanded={menuOpen}
                aria-controls="demo-navigation"
                onClick={() => setMenuOpen((value) => !value)}
                data-demo-menu
              >
                {menuOpen ? '閉じる −' : 'メニュー ＋'}
              </button>
            </div>
            <nav
              className={`demo-site__navigation${menuOpen ? ' is-open' : ''}`}
              id="demo-navigation"
              aria-label="技術デモ内の移動"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setMenuOpen(false);
                  toggle.current?.focus();
                }
              }}
            >
              <a
                className="demo-site__nav-link"
                href="#demo-collection"
                onClick={() => setMenuOpen(false)}
              >
                Collection
              </a>
            </nav>
            <div className="demo-site__hero">
              <div className="demo-site__copy">
                <p className="demo-site__kicker">FORM FOLLOWS INTENT.</p>
                <h3 className="demo-site__title">
                  Quiet form.
                  <br className="demo-site__break" />
                  Clear purpose.
                </h3>
                <p className="demo-site__description">
                  {longCopy
                    ? '見た目の美しさと、使う人への配慮。その両方を大切に、日々の暮らしに静かに寄り添うものを。文章が増えたときも、要素の高さが自然に伸び、内容を切り捨てない構造です。'
                    : 'かたちに意図を。日々の暮らしに、静かな余白を。'}
                </p>
                <a className="demo-site__link" href="#demo-collection">
                  コレクションを見る{' '}
                  <span className="demo-site__arrow" aria-hidden="true">
                    ↗
                  </span>
                </a>
              </div>
              <div className="demo-site__visual">
                <Artwork />
              </div>
            </div>
            <div className="demo-site__collection" id="demo-collection">
              <p className="demo-site__section-label">THE COLLECTION / かたちを見つめる</p>
              <div className="demo-site__cards">
                <div className="demo-site__item">
                  <span
                    className="demo-site__item-shape demo-site__item-shape--circle"
                    aria-hidden="true"
                  />
                  <span className="demo-site__item-name">01 — Balance</span>
                </div>
                <div className="demo-site__item">
                  <span
                    className="demo-site__item-shape demo-site__item-shape--arch"
                    aria-hidden="true"
                  />
                  <span className="demo-site__item-name">02 — Rhythm</span>
                </div>
                <div className="demo-site__item">
                  <span
                    className="demo-site__item-shape demo-site__item-shape--square"
                    aria-hidden="true"
                  />
                  <span className="demo-site__item-name">03 — Structure</span>
                </div>
              </div>
            </div>
            <p className="demo-site__disclaimer">
              この画面は、レイアウト・文量・操作性を確かめるための架空のサイトです。
            </p>
          </div>
        </div>
      </div>
      <p
        className="playground__status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-demo-status
      >
        <span className="playground__size-status">画面幅：{labels[size]} ／ </span>文章量：
        {longCopy ? '長文' : '標準'}
      </p>
      <ul className="playground__notes">
        <li className="playground__note">画面幅に応じて、同じ内容を再配置。</li>
        <li className="playground__note">文章の量に合わせて、高さが自然に変化。</li>
        <li className="playground__note">キーボードでも、移動・開閉が可能。</li>
      </ul>
      <MotionFilm />
    </section>
  );
}
