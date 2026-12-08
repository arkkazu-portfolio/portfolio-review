import Image from 'next/image';
import seeznPreview from '@/assets/seezn-preview.webp';
import kazuPreview from '@/assets/kazu-test-preview.webp';
import studioTanakaPreview from '@/assets/studio-tanaka-preview.webp';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { Playground } from '@/components/Playground';

const steps = [
  {
    number: '01',
    english: 'ALIGN',
    title: '意図を揃える。',
    text: '仕様と担当範囲を確認し、デザインの意図を実装につなげます。',
  },
  {
    number: '02',
    english: 'BUILD',
    title: '使えるかたちに。',
    text: 'HTML・CSS・JavaScriptによる実装と、PHPを用いたWordPressのオリジナルテーマ開発に対応します。',
  },
  {
    number: '03',
    english: 'VERIFY',
    title: '仕上がりを確かめる。',
    text: '自作の「figma-design-overlay」でデザインと実装画面を重ね合わせ、透かしチェックで位置や余白のずれを目視でも確認します。表示速度・HTMLの妥当性・操作性は別途検証し、案件要件に応じてアクセシビリティにも対応します。',
  },
  {
    number: '04',
    english: 'CARE',
    title: 'その先を支える。',
    text: '公開作業から保守、顧客対応まで。更新する人、使う人のことを考えます。',
  },
];
const skills = [
  'HTML / CSS（SCSS）/ JavaScript / PHP',
  'WordPress（オリジナルテーマ開発）',
  'Git',
  'Figmaからの実装',
  'Vite',
  'Tailwind CSS',
  'Next.js（個人制作）',
];
const projects = [
  {
    name: 'スタジオタナカ',
    nameClass: 'project__name',
    category: 'WORDPRESS WEBSITE',
    caption: 'STUDIO TANAKA / WEBSITE',
    url: 'https://www.studio-tanaka.co.jp/',
    image: studioTanakaPreview,
    alt: '花で飾られたスタジオとロゴを表示した、スタジオタナカのトップ画面',
    imageLabel: 'STUDIO TANAKA / WEBSITE — スタジオタナカの公開サイトを新しいタブで見る',
    description: (
      <>
        フォトスタジオのWebサイト。Tailwind
        CSSによるコーディング、PHPによるオリジナルテーマの実装とWordPress構築、公開・保守を担当。
      </>
    ),
    roles: [
      ['担当', 'コーディング・PHPテンプレート実装'],
      ['対応', 'WordPress構築・公開・保守'],
    ],
    tags: ['WordPress / PHP', 'Tailwind CSS', 'Maintenance'],
    linkLabel: 'スタジオタナカの公開サイトを見る',
  },
  {
    name: '.SEEZN',
    nameClass: 'project__name project__name--struck',
    category: 'WEBSITE IMPLEMENTATION',
    caption: (
      <>
        <span className="project__name project__name--struck">.SEEZN</span> / PERSONAL PROJECT
      </>
    ),
    url: 'https://seezn.net/bbq/',
    image: seeznPreview,
    alt: '.SEEZNのBBQページのトップ画面',
    imageLabel: '.SEEZN / PERSONAL PROJECT — 公開サイトを新しいタブで見る',
    description: (
      <>
        提供されたデザインを基に、
        <br className="project__break" />
        Next.jsで環境構築から実装・公開まで。
      </>
    ),
    roles: [
      ['デザイン', '提供デザインを使用'],
      ['担当', '環境構築・実装・公開'],
    ],
    tags: ['Next.js', 'Implementation', 'Launch'],
    linkLabel: (
      <span className="text-link__label">
        <span className="project__name project__name--struck">.SEEZN</span>の公開サイトを見る
      </span>
    ),
  },
  {
    name: 'WP + Next.js',
    nameClass: 'project__name',
    category: 'HEADLESS CMS TEST',
    caption: 'HEADLESS CMS / TEST SITE',
    url: 'https://www.kazu-test.com/',
    image: kazuPreview,
    alt: 'コンクリート建築の写真を背景に「WP + Next.js」と表示したテストサイトのトップページ',
    imageLabel: 'HEADLESS CMS / TEST SITE — WP + Next.jsのテストサイトを新しいタブで見る',
    description: (
      <>
        WordPressをCMS、Next.jsを表示側にしたヘッドレスCMSのテストサイト。カスタム投稿・カスタムフィールドの表示を検証しています。問い合わせフォームはNext.jsのServer
        ActionsとResendを使用。入力チェック・確認画面・管理者通知・自動返信メールに対応しています。
      </>
    ),
    roles: [
      ['種別', '技術検証用のテストサイト'],
      ['担当', 'WordPress・Next.jsの連携と実装'],
    ],
    tags: ['WordPress', 'Next.js', 'Headless CMS'],
    linkLabel: 'WP + Next.jsのテストサイトを見る',
  },
];

export default function Home() {
  return (
    <>
      <div className="page-top" id="top">
        <Header />
      </div>
      <main className="main-content" id="main-content">
        <Hero />
        <section className="work l-section" id="work" aria-labelledby="work-title">
          <div className="section-heading" data-reveal>
            <div className="section-heading__title">
              <span className="section-heading__eyebrow">01 / SELECTED PROJECTS</span>
              <h2 className="section-heading__text" id="work-title">
                Selected work
              </h2>
            </div>
            <p className="section-heading__description">
              担当範囲
              <br className="section-heading__break" />
              実装の工夫
            </p>
          </div>
          {projects.map((project, index) => (
            <article className="project" key={project.name} data-reveal>
              <a
                className="project__image-link"
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={project.imageLabel}
              >
                {/* CSP で style 属性を許可しないため、next/image が付ける color:transparent を空にして出力させない。 */}
                <Image
                  className="project__image"
                  src={project.image}
                  alt={project.alt}
                  sizes="(max-width: 767px) 92vw, 58vw"
                  style={{ color: '' }}
                />
                <span className="project__image-caption">{project.caption}</span>
                <span className="project__image-arrow" aria-hidden="true">
                  ↗
                </span>
              </a>
              <div className="project__info">
                <div className="project__summary">
                  <p className="project__index">
                    {String(index + 1).padStart(2, '0')} / {project.category}
                  </p>
                  <h3 className="project__title">
                    <span className={project.nameClass}>{project.name}</span>
                  </h3>
                  <p className="project__description">{project.description}</p>
                </div>
                <dl className="project__roles">
                  {project.roles.map(([term, definition]) => (
                    <div className="project__role" key={term}>
                      <dt className="project__term">{term}</dt>
                      <dd className="project__definition">{definition}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="project__tags">
                  {project.tags.map((tag) => (
                    <li className="project__tag" key={tag}>
                      {tag}
                    </li>
                  ))}
                </ul>
                <a
                  className="text-link"
                  href={project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {project.linkLabel}
                  <span className="text-link__arrow" aria-hidden="true">
                    ↗
                  </span>
                  <span className="visually-hidden">（新しいタブ）</span>
                </a>
              </div>
            </article>
          ))}
        </section>
        <Playground />
        <section className="approach l-section" id="approach" aria-labelledby="approach-title">
          <div className="section-heading" data-reveal>
            <div className="section-heading__title">
              <span className="section-heading__eyebrow">03 / THE APPROACH</span>
              <h2 className="section-heading__text" id="approach-title">
                Beyond the build<span className="section-heading__period">.</span>
              </h2>
            </div>
            <p className="section-heading__description">
              実装する。確かめる。
              <br className="section-heading__break" />
              支え続ける。
            </p>
          </div>
          <ol className="process">
            {steps.map((step) => (
              <li className="process__step" key={step.number} data-reveal>
                <span className="process__number">
                  {step.number}
                  <span className="process__english"> / {step.english}</span>
                </span>
                <h3 className="process__title">{step.title}</h3>
                <p className="process__description">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="ai-note" data-reveal>
            <p className="ai-note__label">
              AUGMENTED BY AI.
              <br className="ai-note__break" />
              GUIDED BY EXPERIENCE.
            </p>
            <div className="ai-note__body">
              <h3 className="ai-note__title">AIを使い、判断と検証を重ねる。</h3>
              <p className="ai-note__description">
                複数案件を進めるため、OrcaでCodex・ClaudeなどのAIエージェントを活用。変更範囲と検証項目を明確にし、保守しやすい構造と実装後の表示・操作確認を重視しています。
              </p>
            </div>
          </div>
        </section>
        <section className="about l-section" id="about" aria-labelledby="about-title">
          <div className="about__intro" data-reveal>
            <span className="section-heading__eyebrow">04 / THE PERSON BEHIND THE WORK</span>
            <h2 className="about__headline" id="about-title">
              つくる人にも、
              <br className="about__break" />
              使う人にも。
            </h2>
          </div>
          <div className="about__body" data-reveal>
            <div className="about__identity">
              <h3 className="about__name">新井 一充</h3>
              <p className="about__role">WEB IMPLEMENTATION / WORDPRESS</p>
            </div>
            <p className="about__description">
              提供されたデザインを基に、Webサイトの実装から公開・保守、顧客対応まで担当しています。業務で制作するWordPressサイトは、すべてオリジナルテーマで構築。PHPでテンプレートを実装し、投稿データの動的な表示や既存機能の改修に対応しています。
            </p>
            <p className="about__description">
              業務と並行して、新しい技術の学習と検証を続けています。Next.jsやWordPressのヘッドレスCMS構築などを個人制作で試し、実装の幅と品質の向上に取り組んでいます。
            </p>
            <dl className="about__facts">
              <div className="about__fact">
                <dt className="about__term">所属・経歴</dt>
                <dd className="about__definition">
                  2019年7月からWeb制作会社に勤務し、Webサイトの制作・構築・運用に従事しています。
                </dd>
              </div>
              <div className="about__fact">
                <dt className="about__term">働き方</dt>
                <dd className="about__definition">リモートワークを希望。</dd>
              </div>
            </dl>
            <ul className="skill-list">
              {skills.map((skill) => (
                <li className="skill-list__item" key={skill}>
                  {skill}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <a className="site-footer__wordmark" href="#top">
          ARAI<span className="visually-hidden">ページの先頭へ</span>
        </a>
        <p className="site-footer__credit">
          INTENT, IN MOTION.
          <br className="site-footer__break" />
          新井 一充 — Portfolio
        </p>
        <a className="site-footer__top" href="#top">
          BACK TO TOP{' '}
          <span className="site-footer__arrow" aria-hidden="true">
            ↑
          </span>
        </a>
      </footer>
    </>
  );
}
