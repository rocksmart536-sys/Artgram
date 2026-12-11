import TopBar from '../components/TopBar'
import { BG, SECTION_LABEL, setFixed, useBgPrefs, type Section } from '../background'

export default function Settings() {
  const prefs = useBgPrefs()
  return (
    <>
      <TopBar title="Paramètres" back />
      <p className="pad"><b>Arrière-plan</b></p>
      {(Object.keys(BG) as Section[]).map(s => {
        const fixed = prefs[s]
        const auto = fixed === null
        return (
          <section key={s} className="card">
            <div className="row between">
              <b>{SECTION_LABEL[s]}</b>
              <div className="row">
                <small className="muted">{auto ? 'Défilement' : 'Image figée'}</small>
                <button type="button" className={'switch' + (auto ? ' on' : '')} role="switch" aria-checked={auto}
                  aria-label={`Faire défiler les images (${SECTION_LABEL[s]})`}
                  onClick={() => setFixed(s, auto ? 0 : null)} />
              </div>
            </div>
            <p className="muted pad">Touchez une image pour la figer comme fond. Réactivez le défilement avec l’interrupteur.</p>
            <div className="bg-picker">
              {BG[s].map((src, i) => (
                <button key={src} type="button" aria-label={`Image ${i + 1}`} aria-pressed={fixed === i}
                  className={'bg-thumb' + (fixed === i ? ' on' : '')} style={{ backgroundImage: `url('${src}')` }}
                  onClick={() => setFixed(s, i)} />
              ))}
            </div>
          </section>
        )
      })}
    </>
  )
}
