type Props = { items: string[]; value: string; onChange: (v: string) => void; label?: (v: string) => string }
/** Onglets. `items` et `value` sont des identifiants stables ; `label` donne le texte affiché (traduit) pour chacun. */
export default function Tabs({ items, value, onChange, label }: Props) {
  return (
    <div className="tabs">
      {items.map(i => (
        <button key={i} className={'tab' + (i === value ? ' on' : '')} onClick={() => onChange(i)}>{label ? label(i) : i}</button>
      ))}
    </div>
  )
}
