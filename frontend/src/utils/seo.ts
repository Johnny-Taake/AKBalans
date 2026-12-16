export const siteOrigin = 'https://akbalans.ru';
export const seoPages = {
  home: {
    title: 'Бухгалтерское и юридическое сопровождение в Санкт-Петербурге — АК БАЛАНС',
    description: 'Бухгалтерское обслуживание, налоговое консультирование и юридическое сопровождение бизнеса в Санкт-Петербурге. АК БАЛАНС — порядок в учёте и отчётности.',
    path: '/',
  },
  about: {
    title: 'О компании АК БАЛАНС — бухгалтерское сопровождение бизнеса',
    description: 'Более 20 лет АК БАЛАНС помогает компаниям вести бухгалтерские и юридические дела. Постановка и восстановление учёта, сопровождение проверок.',
    path: '/about',
  },
  services: {
    title: 'Бухгалтерские, налоговые и юридические услуги — АК БАЛАНС',
    description: 'Услуги АК БАЛАНС для бизнеса: бухгалтерское обслуживание, юридическое сопровождение, налоговые консультации, кадровое делопроизводство и управленческий учёт.',
    path: '/services',
  },
  advantages: {
    title: 'Преимущества работы с АК БАЛАНС — команда и надёжность',
    description: 'Опытные бухгалтеры и юристы, внутренний контроль, снижение налоговых рисков и долгосрочное сопровождение бизнеса — преимущества АК БАЛАНС.',
    path: '/advantages',
  },
  hero: {
    title: 'Учёт и отчётность вовремя — АК БАЛАНС',
    description: 'Помогаем выстраивать структуру и сдавать отчётность вовремя. Запишитесь на консультацию по сопровождению вашего бизнеса в АК БАЛАНС.',
    path: '/hero',
  },
  consultation: {
    title: 'Запись на консультацию — АК БАЛАНС',
    description: 'Обратитесь в АК БАЛАНС за консультацией по бухгалтерии, налогам и юридическому сопровождению. Свяжитесь с нами по телефону или электронной почте.',
    path: '/consultation',
  },
  reviews: {
    title: 'Отзывы клиентов о компании АК БАЛАНС',
    description: 'Отзывы клиентов о работе АК БАЛАНС: опыт сотрудничества по бухгалтерскому обслуживанию и сопровождению бизнеса.',
    path: '/reviews',
  },
  faq: {
    title: 'Вопросы о бухгалтерском сопровождении бизнеса — АК БАЛАНС',
    description: 'Ответы на частые вопросы о работе с АК БАЛАНС: бухгалтерское сопровождение, изменения законодательства и конфиденциальность данных клиентов.',
    path: '/faq',
  },
  contacts: {
    title: 'Контакты АК БАЛАНС в Санкт-Петербурге — адрес и телефоны',
    description: 'Свяжитесь с АК БАЛАНС: Санкт-Петербург, ул. Ситцевая, д. 5, корп. 2. Телефоны: +7 (905) 222-72-14, +7 (812) 372-69-48. Почта: akbalans@mail.ru.',
    path: '/contacts',
  },
} as const;

export function getPageSeo(pathname: string) {
  const name = pathname.replace(/\/index\.html$/, '').replace(/^\/+|\/+$/g, '') || 'home';
  if (name === 'contact') return seoPages.contacts;
  if (Object.prototype.hasOwnProperty.call(seoPages, name)) return seoPages[name as keyof typeof seoPages];
  // Unknown paths use the landing metadata; the server handles their 404 status.
  return seoPages.home;
}

export function renderSeo(html: string, pathname: string) {
  const page = getPageSeo(pathname);
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const url = siteOrigin + page.path;
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(page.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${escape(page.description)}" />`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${escape(page.title)}" />`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${escape(page.description)}" />`);
}
