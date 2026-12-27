import { APP_NAME } from '../lib/config';

/** Название-наклейка: каждая буква стоит чуть криво, как поставленный вручную блок. */
const Logo = ({ as: Tag = 'h1' }) => (
    <Tag className="logo" aria-label={APP_NAME}>
        {[...APP_NAME.toLowerCase()].map((letter, i) => (
            <span key={i} aria-hidden="true">
                {letter}
            </span>
        ))}
    </Tag>
);

export default Logo;
