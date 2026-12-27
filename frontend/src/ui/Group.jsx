import Icon from './Icon';

/** Список строк на общей карточке, как в настройках телефона. */
export const Group = ({ title, children }) => (
    <section className="group">
        {title && <h2 className="group__title">{title}</h2>}
        <div className="group__card">{children}</div>
    </section>
);

/** Строка списка: ссылка, кнопка или просто подпись со значением. */
export const Row = ({ label, value, href, onClick, danger }) => {
    const Tag = href ? 'a' : onClick ? 'button' : 'div';
    return (
        <Tag
            className={`row${danger ? ' row--danger' : ''}`}
            onClick={onClick}
            {...(href && { href, target: '_blank', rel: 'noreferrer' })}
        >
            <span className="row__label">{label}</span>
            {value !== undefined && <span className="row__value">{value}</span>}
            {href && <Icon name="external" />}
        </Tag>
    );
};
