/** Переключатель: светлая плашка переезжает к выбранному варианту. */
const Segmented = ({ label, value, onChange, options }) => {
    const index = options.findIndex(([key]) => key === value);
    return (
        <div className="segmented" role="group" aria-label={label} style={{ '--count': options.length, '--index': index }}>
            {options.map(([key, text]) => (
                <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
                    {text}
                </button>
            ))}
        </div>
    );
};

export default Segmented;
