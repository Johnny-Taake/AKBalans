// Build readable entry documents from the same data used by Vue. No bot detection:
// this document is also the working no-JavaScript / failed-download fallback.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ABOUT } from '../src/assets/data/content/about.ts';
import { services } from '../src/assets/data/content/services.ts';
import { REVIEWS } from '../src/assets/data/content/rewives.ts';
import { FAQContent } from '../src/assets/data/content/FAQ.ts';
import { CONTACTS } from '../src/assets/data/content/contacts.ts';
import { ADVANTAGES } from '../src/assets/data/content/advantages.ts';
import { sectionIds } from '../src/utils/entryRoute.ts';
import { seoPages } from '../src/utils/seo.ts';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const p = value => `<p>${escape(value)}</p>`;
const names = { home: 'Главная', about: 'О компании', services: 'Услуги', reviews: 'Отзывы', faq: 'Вопросы и ответы', contacts: 'Контакты', advantages: 'Преимущества', hero: 'Учёт и отчётность', consultation: 'Консультация' };
const nav = `<nav aria-label="Разделы сайта">${Object.entries(seoPages).map(([id, page]) => `<a href="${page.path}">${names[id]}</a>`).join(' ')}</nav>`;
const content = {
  home: '<h1>ПОРЯДОК В ЦИФРАХ, РАВНОВЕСИЕ В БИЗНЕСЕ</h1><p>Бухгалтерия · Налоги · Кадры · Документы</p><a href="/consultation">ЗАПИСАТЬСЯ НА КОНСУЛЬТАЦИЮ</a>',
  about: '<h1>О КОМПАНИИ</h1>' + ABOUT.articles.map(p).join('') + '<p>100+ компаний в портфолио · 20 лет опыта · 24/7 клиентская поддержка</p>',
  services: '<h1>УСЛУГИ</h1>' + services.value.map(s => `<section><h2>${escape(s.title)}</h2>${s.article ? p(s.article) : ''}<ul>${s.points.map(point => `<li>${escape(point)}</li>`).join('')}</ul></section>`).join(''),
  advantages: '<h1>ПРЕИМУЩЕСТВА</h1>' + ADVANTAGES.items.map(item => `<section><h2>${escape(item.title)}</h2>${p(item.text)}</section>`).join(''),
  hero: '<h1>ПОМОГАЕМ ВЫСТРАИВАТЬ СТРУКТУРУ И СДАВАТЬ ОТЧЕТНОСТЬ ВОВРЕМЯ</h1><p><a href="/consultation">ЗАПИСАТЬСЯ НА КОНСУЛЬТАЦИЮ</a></p>',
  reviews: '<h1>ОТЗЫВЫ</h1>' + REVIEWS.value.map(r => `<figure><blockquote>${p(r.text)}</blockquote><figcaption>${escape(r.author)}, ${escape(r.position)}</figcaption></figure>`).join(''),
  faq: '<h1>ОТВЕТЫ</h1>' + FAQContent.map(item => `<section><h2>${escape(item.question)}</h2>${p(item.answer)}</section>`).join(''),
  contacts: '<h1>КОНТАКТЫ</h1>' + p(CONTACTS.address) + `<p><a href="mailto:${escape(CONTACTS.email)}">${escape(CONTACTS.email)}</a></p>` + CONTACTS.phones.map(phone => `<p><a href="tel:${phone.replace(/[^+\d]/g, '')}">${escape(phone)}</a></p>`).join(''),
};
content.contacts += '<p>КОМПЛЕКСНОЕ СОПРОВОЖДЕНИЕ ВАШЕГО БИЗНЕСА</p>';
content.consultation = '<h1>ЗАЯВКА НА КОНСУЛЬТАЦИЮ</h1>' + p('Для записи на консультацию позвоните нам или напишите по электронной почте.') + content.contacts.replace('<h1>КОНТАКТЫ</h1>', '<h2>КОНТАКТЫ</h2>');
for (const route of ['', ...sectionIds, 'contact', 'consultation']) {
  const file = new URL(`../dist/${route ? route + '/' : ''}index.html`, import.meta.url);
  const id = route === 'contact' ? 'contacts' : route || 'home';
  if (!content[id]) throw new Error(`Missing readable content: ${route}`);
  let html = readFileSync(file, 'utf8');
  if (!html.includes('<div id="app"></div>')) throw new Error(`Missing application slot: ${route}`);
  html = html.replace('<div id="app"></div>', `<div id="app"><div class="entry-document"><header><a href="/">АК БАЛАНС</a>${nav}</header><main>${content[id]}</main><footer>${nav}</footer></div></div>`)
    .replace('</head>', '<style>html:not(.app-loading) #app:has(.entry-document){opacity:1;pointer-events:auto}html.app-loading #app:has(.entry-document){opacity:0;pointer-events:none}.entry-document{max-width:960px;margin:auto;padding:24px;color:#334155;background:#fff;font:18px/1.65 Arial,sans-serif}.entry-document nav{display:flex;flex-wrap:wrap;gap:16px}.entry-document a{color:#246b88}.entry-document h1,.entry-document h2{line-height:1.2}.entry-document section,.entry-document figure{margin:32px 0}.entry-document blockquote{margin:0}html:not(.app-loading):has(.entry-document),html:not(.app-loading):has(.entry-document) body{height:auto;overflow:auto}</style></head>');
  writeFileSync(file, html);
  writeFileSync(new URL(file.href + '.gz'), gzipSync(html, { level: 9 }));
}
console.log('Generated readable entry content for all route documents.');
