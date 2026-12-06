import { GAME_RULES } from '../src/gameRules.js';
import { getTableRules } from '../src/tableRulesContent.js';
import { firstHandGuides, firstHandImageFiles } from './first-hand-guides.mjs';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const site = 'https://mixtable.io';
const languages = ['en', 'ja'];
const games = Object.keys(GAME_RULES);
const namesJa = ['テキサスホールデム', '5カードオマハ', '5カードオマハ ハイ／ロー', '2-7トリプルドロー', 'ラズ', 'ラズドゥーギ', 'バドゥーギ', 'セブンカードスタッド', 'セブンカードスタッド ハイ／ロー', '牛牛（ニウニウ）'];
const practice = {
  en: {
    index: 'Poker rules by game',
    title: name => name + ' Rules and Examples | MIXTABLE',
    description: name => 'Learn ' + name + ' with a beginner-friendly guide to hand rankings, card examples, and payouts. Practice free against bots on MIXTABLE.',
    heading: name => name + ' rules',
    play: 'Practice free against bots',
    help: 'The game opens preselected. Choose New Game to deal the first hand.',
    house: 'At the MIXTABLE practice table',
    general: 'General rules',
    home: 'MIXTABLE home',
    other: '日本語',
  },
  ja: {
    index: 'ゲーム別ポーカールール',
    title: name => name + 'のルール・役と配当 | MIXTABLE',
    description: name => name + 'の遊び方を初心者向けに解説。役の強さ、カードの具体例、配当を確認し、MIXTABLEでBot相手に無料で練習できます。',
    heading: name => name + 'のルール',
    play: 'Bot相手に無料で練習する',
    help: 'ゲームを選択した状態で開きます。New Gameを押すと最初のハンドが始まります。',
    house: 'MIXTABLEの練習テーブルでの進行と配当',
    general: '一般的なルール',
    home: 'MIXTABLEトップ',
    other: 'English',
  },
};
const general = {
  en: [
    'Hold’em uses a shared board. You may use both, one, or neither of your private cards to make the best five-card hand.',
    'In Omaha, a strong board alone cannot make your hand. Exactly two private cards and three board cards are required.',
    'The best high and a qualifying low can win different halves of a pot. Under Poker TDA tournament rules, the odd chip from splitting an odd total goes to high.',
    'This lowball game rewards low unpaired cards. Aces are high, and a straight or flush weakens your hand.',
    'Razz is stud lowball. In Poker TDA tournaments, a tied winning low’s extra chip is decided by the highest card by suit in the winning five.',
    'Razzdugi combines Razz and Badugi. The two sides evaluate the same deal independently. Confirm the room’s split and odd-chip rules before playing.',
    'In Badugi, start by counting how many cards have unique suits and ranks. Only then compare how low the hands are.',
    'Seven-card stud uses individual cards. In Poker TDA tournaments, a tied payout’s extra chip is decided by the highest card by suit in the winning five.',
    'Stud Eight-or-Better splits between high and a qualifying low. Under Poker TDA rules, the split’s odd chip goes to high, and tied awards use the highest card by suit in the winning five.',
    'Niu Niu compares five-card hands against a banker. Confirm the table’s rules for ties, special hands and payout multipliers.',
  ],
  ja: [
    'ホールデムは共有カードを使うゲームです。強い5枚を作るために、手札は2枚とも使っても、1枚だけ使っても、使わなくても構いません。',
    'オマハでは共有カードだけで役を作れません。必ず手札2枚と共有カード3枚を組み合わせます。',
    'ハイと条件を満たすローがポットを分けるゲームです。Poker TDAの大会規則では、ポットを半分に分けたときの端数チップをハイ側へ渡します。',
    '低いカードの組み合わせを作るローボールです。Aは高く、ペア・ストレート・フラッシュは不利になります。',
    'ラズは低い役を競うスタッドです。Poker TDAの大会規則では、同点時の端数チップは勝ち役5枚の最高カードをスート込みで比較して配ります。',
    'ラズドゥーギでは、同じ配牌からラズとバドゥーギの役を別々に判定します。ポットの分け方や端数処理は、プレイするテーブルの規則を確認しましょう。',
    'バドゥーギは、ランクもスートも重ならないカードの枚数をまず比べます。カードの低さを比べるのは、枚数が同じときです。',
    'セブンカードスタッドは各自に配られたカードで競います。Poker TDAの大会規則では、同点時の端数チップは勝ち役5枚の最高カードをスート込みで比較して配ります。',
    'ハイと条件を満たすローでポットを分けます。Poker TDAの大会規則では、分割時の端数はハイへ渡し、同点時は勝ち役5枚の最高カードをスート込みで比較します。',
    '牛牛は5枚の手札でバンカーと勝負するゲームです。同点、特殊役、配当倍率の扱いは、プレイするテーブルの規則を確認しましょう。',
  ],
};

const href = (game, lang) => (lang === 'ja' ? '/ja' : '') + '/poker/rules/' + game + '/';
const home = lang => lang === 'ja' ? '/ja/' : '/';
const label = (game, lang) => lang === 'ja' ? namesJa[games.indexOf(game)] : GAME_RULES[game].name;
const escape = input => input.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const cards = text => escape(text).replace(/(?:10|[2-9AJQK])[♠♥♦♣](?: (?:10|[2-9AJQK])[♠♥♦♣])*/g, '<span translate="no" class="notranslate">$&</span>');
const list = lang => '<ul class="rules-links">' + games.map(game => '<li><a href="' + href(game, lang) + '">' + escape(label(game, lang)) + '</a></li>').join('') + '</ul>';

export function addRulesLinks(html, lang) {
  const marker = '<!-- RULES_LINKS -->';
  if (!html.includes(marker)) throw new Error('Missing rules links marker for ' + lang);
  return html.replace(marker, '<section class="rules-directory" aria-labelledby="rules-directory-title"><h2 id="rules-directory-title">' + practice[lang].index + '</h2>' + list(lang) + '</section>');
}

export function addRulesToSitemap(xml) {
  if (!xml.includes('</urlset>')) throw new Error('Invalid sitemap');
  const entries = games.flatMap(game => languages.map(lang => '  <url><loc>' + site + href(game, lang) + '</loc></url>'));
  return xml.replace('</urlset>', entries.join('\n') + '\n</urlset>');
}

function renderFirstHandGuide(game, guide, practiceUrl) {
  const paragraph = text => '<p>' + cards(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>') + '</p>';
  const steps = guide.steps.map(step => {
    const image = '/assets/first-hand/' + game + '/' + step.image;
    const figure = step.image ? `<figure><picture>
      <source media="(max-width: 600px)" srcset="${image}-mobile.png" width="390" height="900">
      <img src="${image}-desktop.png" width="1440" height="900" loading="lazy" decoding="async" alt="${escape(step.alt)}">
    </picture></figure>` : '';
    return '<li><h3>' + escape(step.title) + '</h3>' + step.paragraphs.map(paragraph).join('') + figure + '</li>';
  });
  return `<section id="first-hand" class="first-hand" aria-labelledby="first-hand-title">
    <h2 id="first-hand-title">${escape(guide.title)}</h2>
    <ol>${steps.join('')}</ol>
    <h3>${escape(guide.exampleTitle)}</h3>
    ${paragraph(guide.example)}
    <a class="first-hand-practice" href="${practiceUrl}">${escape(guide.start)}</a>
  </section>`;
}

function renderRulePage(game, lang) {
  const copy = practice[lang];
  const data = getTableRules(game, lang);
  const guide = firstHandGuides[game]?.[lang];
  const practiceUrl = '/poker/?game=' + game;
  const name = label(game, lang);
  const other = lang === 'ja' ? 'en' : 'ja';
  const url = site + href(game, lang);
  const title = copy.title(name);
  const description = copy.description(name);
  const heading = copy.heading(name);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: heading,
    description,
    inLanguage: lang,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    publisher: { '@type': 'Organization', name: 'MIXTABLE', url: site },
  };
  const section = ({ label: name, description: text }) => '<section><h3>' + escape(name) + '</h3><p>' + cards(text) + '</p></section>';
  const [basics, flow, ranks, payouts, example] = data.sections;
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)}</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${url}">
  ${[...languages, 'x-default'].map(code => '<link rel="alternate" hreflang="' + code + '" href="' + site + href(game, code === 'ja' ? 'ja' : 'en') + '">').join('\n  ')}
  <meta property="og:type" content="article">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${site}/assets/poker-share.jpg">
  <meta property="og:locale" content="${lang === 'ja' ? 'ja_JP' : 'en_US'}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/assets/poker-rules.css">
  <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>
</head>
<body>
  <header><a href="${home(lang)}">${copy.home}</a><a href="${href(game, other)}" lang="${other}" hreflang="${other}" translate="no" class="notranslate">${copy.other}</a></header>
  <main>
    <article>
      <h1>${escape(heading)}</h1>
      <p class="objective">${escape(data.objective)}</p>
      <a class="practice" href="${practiceUrl}">${copy.play}</a>
      <p>${copy.help}</p>${guide ? `
      <p><a href="#first-hand">${escape(guide.title)}</a></p>` : ''}
      <section>
        <h2>${copy.general}</h2>
        <p>${escape(general[lang][games.indexOf(game)])}</p>
        ${general[lang][games.indexOf(game)].includes('Poker TDA') ? '<p><a href="https://www.pokertda.com/view-poker-tda-rules/">Poker TDA</a></p>' : ''}
        ${section(ranks)}
        ${section(example)}
      </section>
      <section>
        <h2>${copy.house}</h2>
        ${[basics, flow, payouts].map(section).join('\n        ')}
        ${data.sidePots ? '<p>' + escape(data.sidePots) + '</p>' : ''}
      </section>${guide ? '\n      ' + renderFirstHandGuide(game, guide, practiceUrl) : ''}
    </article>
    <nav aria-labelledby="related-rules"><h2 id="related-rules">${copy.index}</h2>${list(lang)}</nav>
  </main>
</body>
</html>
`;
}

export async function writeRulePages(output) {
  for (const game of games) {
    for (const lang of languages) {
      const file = join(output, href(game, lang).slice(1), 'index.html');
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, renderRulePage(game, lang));
    }
  }
  await copyFile(new URL('./poker-rules.css', import.meta.url), join(output, 'assets/poker-rules.css'));
  for (const file of firstHandImageFiles()) {
    const destination = join(output, 'assets/first-hand', file);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(new URL('../deploy/pages/first-hand/' + file, import.meta.url), destination);
  }
  const sitemap = join(output, 'sitemap.xml');
  await writeFile(sitemap, addRulesToSitemap(await readFile(sitemap, 'utf8')));
}
