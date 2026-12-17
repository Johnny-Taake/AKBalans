# Разделы и индексация

Основные адреса: `/`, `/about`, `/services`, `/reviews`, `/faq`, `/contacts`.
У каждого свой title, description и абсолютный canonical без параметров и завершающего слеша. Sitemap содержит только эти адреса.

`npm run build` генерирует метаданные и затем читаемый HTML соответствующего раздела из тех же данных, которые использует Vue (`scripts/prerender-content.mjs`). Это обычный HTML для всех посетителей, без определения роботов. При отключённом JavaScript доступны текст и навигация; после запуска Vue документ заменяется существующим интерактивным интерфейсом. Это статическое содержимое с клиентским улучшением, а не SSR-гидратация Vue. Описания всех услуг остаются в DOM закрытых диалогов; ответы FAQ уже присутствуют в DOM.

При выборе раздела в меню History API добавляет запись; при обычной прокрутке заменяет текущую. Адрес меняется после остановки прокрутки, когда раздел занимает контрольную линию в верхних 35% окна. Промежуточные разделы при программном плавном переходе не меняют адрес. Back/Forward открывают соответствующий раздел без перезагрузки. Модифицированные клики по ссылкам сохраняют стандартное поведение браузера. UTM-параметры сохраняются, но не входят в canonical.

Nginx отдаёт основные документы с 200, неизвестные адреса с 404. `/home` и `/index.html` перенаправляются на `/`, `/contact` — на `/contacts`. Завершающий слеш и `/index.html` у разделов нормализуются через 301. Редиректы относительные: внешний TLS-прокси не должен подменять их внутренними HTTP-адресами. Прежние второстепенные входы `/advantages`, `/hero`, `/consultation` сохраняются вне sitemap с canonical главной.

## Проверки до публикации

До первого отображения inline-скрипт добавляет `app-loading`: текстовый документ временно скрыт на время штатного экрана загрузки. При `site-ready` класс удаляется; при ошибке или истечении 20 секунд текстовая версия становится доступной, если Vue ещё не заменил её. Без JavaScript класс не добавляется, поэтому HTML сразу читаем. Проверка user-agent для этого не используется.

- `npm run build`
- `node --experimental-strip-types --test scripts/seo.test.mjs scripts/section-url.test.mjs scripts/entry-route.test.mjs scripts/loading.test.mjs scripts/section-navigation.test.mjs scripts/entry-anchor.test.mjs scripts/section-snap.test.mjs scripts/viewport-toolbar.test.mjs`
- `scripts/seo-browser.test.mjs`: запуск через установленный Playwright, `PLAYWRIGHT_MODULE` — путь к модулю, `CHROMIUM_PATH` — путь к браузеру, `TEST_SITE_URL` — локальный Nginx. Проверяет HTML без JS, 200/301/404, canonical, прямой вход, меню, историю, прокрутку, диалог услуги и перезагрузку. `TEST_BROWSER=webkit` включает WebKit при наличии совместимой версии.
- `scripts/menu-cold-load.test.mjs`: переходы с задержанными импортами, оба режима прокрутки.

## После публикации

Проверить HTTPS-ответы всех шести адресов, редиректы www/без www, `/contact`, слеши и `/index.html`, сохранение параметров, отсутствие внутреннего порта в Location. Проверить 404 для несуществующего URL.

В Search Console для каждого основного адреса выполнить «Проверить опубликованную страницу»: посмотреть отрендеренный HTML, содержимое раздела и canonical, затем запросить индексирование. После повторного обхода сравнить заявленный canonical с выбранным Google и проверить sitemap. Старые исключения для корректных редиректов и альтернативных адресов нормальны; не нужно добиваться их самостоятельной индексации. Индексация и выбор canonical остаются решением поисковой системы.

Основания:

- <https://developers.google.com/search/docs/crawling-indexing/javascript/lazy-loading>
- <https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics>
- <https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls>
