'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { Artwork } from './Artwork';
import { useMotion } from './MotionProvider';

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const { reduced } = useMotion();
  useGSAP(
    () => {
      if (reduced) return;
      const query = gsap.utils.selector(root);
      let cancelled = false;
      let startFrame = 0;
      if (window.scrollY < 40) {
        gsap.set(query('[data-hero-line]'), { yPercent: 28, clipPath: 'inset(0 0 35% 0)' });
        // SPの登場演出の間も、カードが紹介文より上に収まるように初期位置をずらしておく。
        gsap.set(query('[data-hero-art]'), { y: 32, rotation: -10, scale: 0.94 });
        gsap.set(query('[data-hero-intro]'), { y: 24 });
        const intro = gsap
          .timeline({ paused: true, defaults: { ease: 'power2.inOut' } })
          .to(
            query('[data-hero-line]'),
            {
              yPercent: 0,
              clipPath: 'inset(0 0 0% 0)',
              duration: 1.65,
              stagger: 0.24,
              clearProps: 'transform,clipPath',
            },
            0.12,
          )
          .to(
            query('[data-hero-art]'),
            { y: 0, rotation: 0, scale: 1, duration: 1.9, clearProps: 'transform' },
            0.4,
          )
          .to(query('[data-hero-intro]'), { y: 0, duration: 1.15, clearProps: 'transform' }, 0.92);
        // フォントの読み込み後に登場演出を始める。tween はすべてこの GSAP コンテキストで管理し、片付け時にまとめて戻す。
        void document.fonts.ready.then(() => {
          if (cancelled) return;
          startFrame = requestAnimationFrame(() => {
            if (cancelled) return;
            if (window.scrollY >= 40) intro.progress(1);
            else intro.play();
          });
        });
      }
      const media = gsap.matchMedia();
      media.add({ desktop: '(min-width: 768px)', all: 'all' }, (context) => {
        const desktop = context.conditions?.desktop;
        const art = query('[data-hero-art]')[0] as HTMLElement;
        const scrollStart = () => {
          let top = 0;
          let element: HTMLElement | null = art;
          while (element) {
            top += element.offsetTop;
            element = element.offsetParent as HTMLElement | null;
          }
          return Math.max(0, top - window.innerHeight * 0.6);
        };
        // カードが画面内にある間に、主な変形を終える。
        gsap
          .timeline({
            scrollTrigger: {
              trigger: art,
              start: scrollStart,
              end: () => scrollStart() + Math.min(desktop ? 180 : 240, window.innerHeight * 0.32),
              scrub: 0.2,
              invalidateOnRefresh: true,
            },
          })
          .to(
            query('[data-hero-card]'),
            {
              rotation: 0,
              rotateY: 0,
              scale: desktop ? 1.08 : 1.04,
              yPercent: desktop ? 18 : 12,
              xPercent: desktop ? 6 : 0,
              ease: 'none',
            },
            0,
          )
          .to(
            query('[data-reference]'),
            {
              rotation: -4,
              x: desktop ? 12 : 8,
              y: desktop ? 24 : 20,
              ease: 'none',
            },
            0,
          );
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(startFrame);
        media.revert();
      };
    },
    { scope: root, dependencies: [reduced], revertOnUpdate: true },
  );

  return (
    <section className="hero" ref={root} aria-labelledby="hero-title">
      <div className="hero__eyebrow">
        <p className="hero__role">
          <span className="hero__dot" aria-hidden="true" />
          WEB IMPLEMENTATION &amp; WORDPRESS
        </p>
      </div>
      <div className="hero__composition">
        <h1
          className="hero__title"
          id="hero-title"
          aria-label="新井一充。デザインの意図を、動くかたちへ。"
        >
          <span className="hero__line hero__line--first" data-hero-line aria-hidden="true">
            INTENT,
          </span>
          <span className="hero__line hero__line--second" data-hero-line aria-hidden="true">
            IN MOTION<span className="hero__period">.</span>
          </span>
        </h1>
        <div className="hero-art" data-hero-art aria-hidden="true">
          <div className="hero-art__reference" data-reference>
            <span className="hero-art__reference-label">DESIGN REFERENCE</span>
            <div className="hero-art__grid" />
          </div>
          <div className="hero-art__card" data-hero-card>
            <div className="hero-art__nav">
              <span className="hero-art__brand">mono /</span>
              <span className="hero-art__links">OBJECTS &nbsp; JOURNAL &nbsp; ↗</span>
            </div>
            <p className="hero-art__headline">
              Quiet form.
              <br className="hero-art__break" />
              Clear purpose.
            </p>
            <div className="hero-art__object">
              <Artwork />
            </div>
            <span className="hero-art__caption">CONCEPT OBJECT / INTERACTIVE STUDY</span>
          </div>
        </div>
      </div>
      <div className="hero__intro" data-hero-intro>
        <p className="hero__japanese">
          デザインの意図を、
          <br className="hero__break" />
          動くかたちへ。
        </p>
        <p className="hero__description">
          提供デザインから、実装・WordPress構築へ。
          <br className="hero__break" />
          公開後の保守まで見据え、
          <br className="hero__break" />
          使いやすさと更新のしやすさを考えます。
        </p>
        <a className="round-link" href="#work" aria-label="制作実績を見る">
          <span className="round-link__arrow" aria-hidden="true">
            ↘
          </span>
        </a>
      </div>
    </section>
  );
}
