'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useMotion } from './MotionProvider';

const scenes = [
  { title: '0:00', copy: 'はじめから見る', start: 0 },
  { title: '0:03', copy: '3秒から見る', start: 3 },
  { title: '0:07', copy: '7秒から見る', start: 7 },
];
const filmDuration = 10;
const rangeEnd = 9.95;

type NetworkInformationLike = { saveData?: boolean };
const subscribeNothing = () => () => {};
// データ節約の設定はブラウザだけで分かるため、書き出したHTMLでは false として扱う。
function readSaveData() {
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  return Boolean(connection?.saveData);
}

export function MotionFilm() {
  const { reduced } = useMotion();
  const track = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const desired = useRef(0);
  const manual = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [nearby, setNearby] = useState(false);
  const [failed, setFailed] = useState(false);
  const [following, setFollowing] = useState(true);
  const [position, setPosition] = useState(0);
  const [controlPosition, setControlPosition] = useState(0);
  const [message, setMessage] = useState('');
  const saveData = useSyncExternalStore(subscribeNothing, readSaveData, () => false);
  const [loadRequested, setLoadRequested] = useState(false);
  const [captions, setCaptions] = useState(false);
  const [canPin, setCanPin] = useState(false);
  const enabled = !reduced && !failed;
  const canLoad = nearby && !reduced && !failed && (!saveData || loadRequested);
  const scene = position >= scenes[2].start ? 2 : position >= scenes[1].start ? 1 : 0;
  const elapsedSeconds = position >= rangeEnd ? filmDuration : Math.floor(position);
  const elapsedTime = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}`;

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearby(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function requestPosition(seconds: number) {
    const media = video.current;
    if (!media || media.readyState < 2 || !Number.isFinite(media.duration)) return;
    desired.current = Math.max(0, Math.min(seconds, media.duration - 1 / 24));
    if (!media.seeking && Math.abs(media.currentTime - desired.current) > 1 / 48)
      media.currentTime = desired.current;
  }

  function presentPosition() {
    const media = video.current;
    if (!media) return;
    if (enabled && Math.abs(media.currentTime - desired.current) > 1 / 48) {
      media.currentTime = desired.current;
      return;
    }
    setPosition(media.currentTime);
    setControlPosition(media.currentTime);
  }

  useEffect(() => {
    const media = video.current;
    if (reduced) {
      media?.pause();
      desired.current = media?.currentTime ?? 0;
    }
  }, [reduced]);

  // 字幕の表示は video 要素の textTracks に反映する。読み込み後にも同じ状態を適用する。
  useEffect(() => {
    const media = video.current;
    if (!media || media.textTracks.length === 0) return;
    media.textTracks[0].mode = captions ? 'showing' : 'disabled';
  }, [captions, loaded]);

  // 固定表示の余白は、映像を読み込む予定がある時点で確保する。読み込み完了で余白を足すと、
  // ページ内リンクでこの区画を通過した後に下の内容がずれ、移動先からはみ出してしまう。
  const willPlay = loaded || !saveData || loadRequested;
  useEffect(() => {
    const stage = track.current?.firstElementChild;
    if (!stage) return;
    const measure = () => {
      const header =
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--header-height'),
        ) || 80;
      setCanPin(
        enabled &&
          willPlay &&
          innerWidth >= 768 &&
          stage.getBoundingClientRect().height <= innerHeight - header - 48,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [enabled, willPlay]);

  useEffect(() => {
    if (!enabled || !loaded || !following) return;
    let frame: number | null = null;
    const update = () => {
      frame = null;
      if (manual.current) return;
      const element = track.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) return;
      const media = video.current;
      if (!media) return;
      const pinned = getComputedStyle(element).getPropertyValue('--film-pinned').trim() === '1';
      const header =
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--header-height'),
        ) || 80;
      const distance = pinned
        ? element.offsetHeight - element.firstElementChild!.getBoundingClientRect().height
        : rect.height + innerHeight * 0.3;
      const progress = pinned
        ? (header + 24 - rect.top) / Math.max(1, distance)
        : (innerHeight * 0.65 - rect.top) / distance;
      requestPosition(Math.min(1, Math.max(0, progress)) * (media.duration - 1 / 24));
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(update);
    };
    // 位置バーや場面ボタンで動かした後は、次にスクロールするまでその位置を保つ。連動を停止した場合は停止したままにする。
    const resumeFromInput = (event: Event) => {
      if (
        event instanceof WheelEvent &&
        (event.ctrlKey || event.metaKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX))
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      )
        return;
      if (
        event instanceof KeyboardEvent &&
        !['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)
      )
        return;
      if (manual.current) setMessage('');
      manual.current = false;
      schedule();
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('wheel', resumeFromInput, { passive: true });
    window.addEventListener('touchmove', resumeFromInput, { passive: true });
    window.addEventListener('keydown', resumeFromInput);
    const observer = new ResizeObserver(schedule);
    if (track.current) observer.observe(track.current);
    schedule();
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('wheel', resumeFromInput);
      window.removeEventListener('touchmove', resumeFromInput);
      window.removeEventListener('keydown', resumeFromInput);
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [enabled, loaded, following, canPin]);

  useEffect(() => {
    if (!canLoad || loaded || failed) return;
    const timeout = window.setTimeout(() => {
      setFailed(true);
      setMessage('映像を読み込めませんでした。静止画と下の説明をご覧ください。');
    }, 15000);
    return () => clearTimeout(timeout);
  }, [canLoad, loaded, failed]);

  function alignScrollPosition(seconds: number) {
    const element = track.current;
    const media = video.current;
    if (
      !element ||
      !media ||
      !Number.isFinite(media.duration) ||
      getComputedStyle(element).getPropertyValue('--film-pinned').trim() !== '1'
    )
      return;
    const header =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) ||
      80;
    const distance =
      element.offsetHeight - element.firstElementChild!.getBoundingClientRect().height;
    const progress = Math.min(1, Math.max(0, seconds / (media.duration - 1 / 24)));
    window.scrollTo({
      top: window.scrollY + element.getBoundingClientRect().top - header - 24 + progress * distance,
      behavior: 'instant',
    });
  }

  function seek(seconds: number) {
    manual.current = true;
    if (following) alignScrollPosition(seconds);
    setMessage(
      following
        ? '位置を変更しました。スクロールすると映像が連動します。'
        : '位置を変更しました。スクロール連動は停止中です。',
    );
    setControlPosition(seconds);
    requestPosition(seconds);
  }

  // 連動を再開したときは、操作部のレイアウトが確定してからスクロール位置を合わせる。
  useLayoutEffect(() => {
    if (!following || !manual.current) return;
    alignScrollPosition(desired.current);
    manual.current = false;
  }, [following]);

  return (
    <article className="motion-film" data-motion-film>
      <div className="motion-film__intro">
        <div className="motion-film__heading-group">
          <p className="motion-film__eyebrow">MOTION STUDY / 10 SECONDS</p>
          <h3 className="motion-film__heading">
            Form in motion<span className="motion-film__period">.</span>
          </h3>
        </div>
        <p className="motion-film__lead">
          下にスクロールすると映像が進み、
          <br className="motion-film__break" />
          上にスクロールすると巻き戻ります。
          <br className="motion-film__break" />
          <a className="motion-film__skip" href="#motion-film-description">
            映像の先へ ↓
          </a>
        </p>
      </div>
      <div
        className={`motion-film__track${canPin ? ' is-pinned' : ''}`}
        ref={track}
        data-film-track
      >
        <div className="motion-film__stage">
          <div className={`motion-film__frame${loaded && enabled ? ' is-ready' : ''}`}>
            {/* CSP で style 属性を許可しないため、next/image が付ける color:transparent を空にして出力させない。 */}
            <Image
              className="motion-film__poster"
              src="/media/intent-motion-higgsfield-poster.webp"
              alt="暗い背景に浮かぶ銀色の金属リボンの造形"
              width={854}
              height={480}
              sizes="(max-width: 767px) 92vw, 90vw"
              loading="lazy"
              style={{ color: '' }}
            />
            <video
              className="motion-film__video"
              ref={video}
              width={854}
              height={480}
              muted
              playsInline
              preload={canLoad ? 'auto' : 'none'}
              src={canLoad ? '/media/intent-motion-higgsfield-10s.mp4' : undefined}
              onLoadedData={() => {
                setLoaded(true);
                setMessage('');
              }}
              onSeeked={presentPosition}
              onError={() => {
                setFailed(true);
                setMessage('映像を読み込めませんでした。静止画と下の説明をご覧ください。');
              }}
              aria-label="銀色の金属リボンのモーションデモ。位置バーと場面ボタンで操作できます。"
              aria-describedby="motion-film-description"
              data-film-video
            >
              <track
                className="motion-film__captions"
                kind="captions"
                src="/media/intent-motion-higgsfield-ja.vtt"
                srcLang="ja"
                label="映像の説明（音声なし）"
              />
            </video>
            <span className="motion-film__signature" aria-hidden="true">
              ARAI / MOTION LAB
            </span>
            {!captions && (
              <span className="motion-film__frame-note" aria-hidden="true">
                {reduced || failed ? 'STILL FRAME' : 'SCROLL TO SCRUB'}
              </span>
            )}
          </div>
          <div className="motion-film__controls">
            <div className="motion-film__scene" aria-hidden="true">
              <span className="motion-film__scene-number">0{scene + 1} / 03</span>
              <span className="motion-film__scene-name">{elapsedTime}</span>
            </div>
            <label className="motion-film__position">
              <span className="motion-film__position-label">映像の位置</span>
              <input
                className="motion-film__range"
                type="range"
                min="0"
                max={rangeEnd}
                step="0.05"
                value={Math.min(rangeEnd, controlPosition)}
                disabled={!loaded || !enabled}
                onInput={(event) => seek(Number(event.currentTarget.value))}
                aria-valuetext={`${controlPosition.toFixed(1)}秒 / ${filmDuration}秒、${scenes[scene].title}`}
                data-film-range
              />
            </label>
            <button
              className="motion-film__follow"
              type="button"
              disabled={!loaded || !enabled}
              aria-pressed={following && enabled}
              onClick={() => {
                manual.current = true;
                setFollowing((value) => !value);
                setMessage(
                  following ? 'スクロール連動を停止しました。' : 'スクロール連動を有効にしました。',
                );
              }}
              data-film-follow
            >
              {following && enabled ? '連動を停止' : 'スクロールと連動'}
            </button>
            <button
              className="motion-film__captions-toggle"
              type="button"
              aria-pressed={captions}
              disabled={!loaded || !enabled}
              onClick={() => setCaptions((value) => !value)}
              data-film-captions
            >
              映像の説明：
              <span className="motion-film__caption-state">
                <span className="motion-film__caption-measure" aria-hidden="true">
                  OFF
                </span>
                <span className="motion-film__caption-value">{captions ? 'ON' : 'OFF'}</span>
              </span>
            </button>
          </div>
          <div className="motion-film__chapters" role="group" aria-label="映像の場面を選択">
            {scenes.map((item, index) => (
              <button
                className={`motion-film__chapter${index === scene ? ' is-current' : ''}`}
                type="button"
                key={item.title}
                disabled={!loaded || !enabled}
                aria-pressed={index === scene}
                onClick={() => seek(item.start + 0.1)}
                data-film-chapter={index}
              >
                <span className="motion-film__chapter-title">
                  0{index + 1} / {item.title}
                </span>
                <span className="motion-film__chapter-copy">{item.copy}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="motion-film__status" role="status" data-film-status>
        {reduced
          ? '動きOFF：静止画を表示しています。'
          : failed
            ? message
            : saveData && !loadRequested
              ? 'データ節約のため静止画を表示しています。'
              : !loaded
                ? '映像は画面に近づいたときに読み込みます。'
                : message || 'スクロール・位置バー・場面ボタンで操作できます。'}
      </p>
      {saveData && !loadRequested && !reduced && (
        <button className="motion-film__retry" type="button" onClick={() => setLoadRequested(true)}>
          映像を読み込む
        </button>
      )}
      {failed && !reduced && (
        <button
          className="motion-film__retry"
          type="button"
          onClick={() => {
            setLoaded(false);
            setFailed(false);
            setMessage('');
          }}
          data-film-retry
        >
          映像を再読み込み
        </button>
      )}
      <p className="motion-film__description" id="motion-film-description">
        Higgsfieldで生成した10秒の映像に、スクロール連動と操作UIを実装した技術デモです。
      </p>
    </article>
  );
}
