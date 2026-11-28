// Petits utilitaires HTTP partagés par les routes.

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Express 4 n'attrape pas les erreurs des handlers async : on les transmet à next().
export const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

// Valide les paramètres d'URL numériques (:id, :cid) pour éviter une erreur Postgres (bigint) en 500.
export function idParam(_req, _res, next, value) {
  if (!/^\d{1,15}$/.test(value)) return next(new HttpError(404, 'introuvable'))
  next()
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Texte obligatoire/optionnel borné en longueur.
export function str(value, { field, min = 0, max, trim = true }) {
  const v = typeof value === 'string' ? (trim ? value.trim() : value) : ''
  if (v.length < min) throw new HttpError(400, `${field} requis`)
  if (v.length > max) throw new HttpError(400, `${field} trop long (max ${max} caractères)`)
  return v
}

// Échappe % et _ pour un ILIKE sûr.
export const likePattern = q => '%' + q.replace(/[\\%_]/g, c => '\\' + c) + '%'

export const paging = query => ({
  limit: Math.min(Math.max(parseInt(query.limit, 10) || 30, 1), 60),
  offset: Math.max(parseInt(query.offset, 10) || 0, 0),
})
