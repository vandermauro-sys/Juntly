import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isConfigured = Boolean(url && key)

export const supabase = isConfigured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null

// Mensagem de erro amigável a partir de um erro do Supabase
export function errMsg(error) {
  if (!error) return ''
  return error.message || String(error)
}

// O Supabase devolve no máximo 1.000 linhas por consulta. Em grupos grandes isso cortaria a lista
// sem avisar, então esta função busca em páginas e junta tudo. A consulta precisa ter uma ordem
// estável (sempre termine com .order('id')), senão linhas podem repetir ou faltar entre as páginas.
export async function fetchAll(build, pageSize = 1000) {
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build().range(from, from + pageSize - 1)
    if (error) return { data: rows.length ? rows : null, error }
    rows.push(...data)
    if (data.length < pageSize) return { data: rows, error: null }
  }
}

// URLs assinadas para fotos privadas (válidas por 1 hora)
export async function signedPhotoUrls(paths) {
  if (!paths.length) return {}
  const { data, error } = await supabase.storage.from('photos').createSignedUrls(paths, 3600)
  if (error) throw error
  const map = {}
  data.forEach((d) => { if (d.signedUrl) map[d.path] = d.signedUrl })
  return map
}
