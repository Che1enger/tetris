const Segmented = ({ label, value, onChange, options }) => (
    <div className="segmented" role="group" aria-label={label}>
        {options.map(([key, text]) => (
            <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
                {text}
            </button>
        ))}
    </div>
);

export default Segmented;
