// Показывает страницу на языке игрока. Приложение передаёт его в адресе: privacy.html?lang=uk
const buttons = [...document.querySelectorAll('header button')];
const show = lang => {
    document.documentElement.lang = lang;
    for (const button of buttons) button.setAttribute('aria-pressed', button.value === lang);
    for (const article of document.querySelectorAll('article')) {
        const shown = article.lang === lang;
        article.classList.toggle('is-shown', shown);
        if (shown) document.title = article.dataset.title;
    }
};

const asked = new URLSearchParams(location.search).get('lang') ?? navigator.language;
show(asked.startsWith('uk') ? 'uk' : 'en');
document.documentElement.classList.add('js');
for (const button of buttons) button.addEventListener('click', () => show(button.value));
