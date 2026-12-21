import { useCallback, useEffect, useState } from 'react'
import { t } from '../i18n'

/** Chargement asynchrone simple : { data, error, loading, reload, setData }. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const run = useCallback(() => {
    setLoading(true)
    fn().then(d => { setData(d); setError(null) }).catch(e => setError(e.message ?? t('err.generic'))).finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { run() }, [run])
  return { data, setData, error, loading, reload: run }
}
