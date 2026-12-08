import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="not-found" id="main-content">
      <p className="not-found__code">404 / NOT FOUND</p>
      <h1 className="not-found__title">ページが見つかりません。</h1>
      <p className="not-found__description">
        URLをご確認いただくか、トップページへお戻りください。
      </p>
      <Link className="text-link" href="/">
        トップページへ戻る
        <span className="text-link__arrow" aria-hidden="true">
          ↗
        </span>
      </Link>
    </main>
  );
}
