import { useEffect, useState } from 'react'
import { signedPhotoUrls, supabase } from '../../../lib/supabase'
import { t } from '../../../lib/i18n'

// Convite para o reconhecimento facial (só aparece se a agência ligou para a viagem)
function FaceCard({ data, lang, onChange }) {
  const { me, hasFace } = data
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function enroll(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true); setError('')
    try {
      const { selfieDescriptor, toVector } = await import('../../../lib/faces')
      const r = await selfieDescriptor(file)
      if (r.error) { setError(t(lang, `face_err_${r.error}`)); return }
      if (!me.face_consent) {
        const { error } = await supabase.from('participants').update({ face_consent: true }).eq('id', me.id)
        if (error) throw error
      }
      const { error } = await supabase.from('participant_faces').upsert({
        participant_id: me.id, trip_id: me.trip_id, descriptor: toVector(r.descriptor)
      })
      if (error) throw error
      setAgree(false)
      onChange()
    } catch {
      setError(t(lang, 'face_err_generic'))
    } finally {
      setBusy(false)
    }
  }

  async function wipe() {
    if (!confirm(t(lang, 'face_delete_confirm'))) return
    await supabase.from('participant_faces').delete().eq('participant_id', me.id)
    await supabase.from('participants').update({ face_consent: false }).eq('id', me.id)
    onChange()
  }

  const selfieButton = (label) => (
    <label className={`btn ${busy || (!hasFace && !agree) ? 'disabled' : ''}`} style={{ margin: 0, opacity: busy || (!hasFace && !agree) ? 0.5 : 1 }}>
      {busy ? t(lang, 'face_working') : label}
      <input type="file" accept="image/*" capture="user" hidden disabled={busy || (!hasFace && !agree)} onChange={enroll} />
    </label>
  )

  if (me.face_consent && hasFace) {
    return (
      <div className="card" style={{ marginBottom: 12 }}>
        <h3>{t(lang, 'face_active')} <span className="badge good">✓</span></h3>
        <p className="muted">{t(lang, 'face_active_body')}</p>
        {error && <div className="error">{error}</div>}
        <div className="row" style={{ gap: 8 }}>
          {selfieButton(t(lang, 'face_redo'))}
          <button className="btn danger" onClick={wipe}>{t(lang, 'face_delete')}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <h3>{t(lang, 'face_title')}</h3>
      <p className="muted">{t(lang, 'face_body')}</p>
      <label className="check field">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        {t(lang, 'face_consent_label')}
      </label>
      {error && <div className="error">{error}</div>}
      {selfieButton(t(lang, 'face_take'))}
    </div>
  )
}

export default function PhotosView({ data, lang, onUpdateMe, onChange }) {
  const { me, photos, trip } = data
  const [mode, setMode] = useState('mine')
  const [urls, setUrls] = useState({})
  const [open, setOpen] = useState(null)

  // Marcações ocultadas ("não sou eu") não contam
  const mine = photos.filter((p) => p.photo_tags.some((tag) => tag.participant_id === me.id && !tag.hidden))
  const list = mode === 'mine' ? mine : photos

  useEffect(() => {
    const missing = list.map((p) => p.storage_path).filter((path) => !urls[path])
    if (missing.length) signedPhotoUrls(missing).then((m) => setUrls((u) => ({ ...u, ...m }))).catch(() => {})
  }, [mode, photos.length, mine.length])

  async function download(photo) {
    const res = await fetch(urls[photo.storage_path])
    const blob = await res.blob()
    const file = new File([blob], `juntly-${photo.id.slice(0, 8)}.jpg`, { type: 'image/jpeg' })
    // No celular, abre a folha de compartilhar (salvar na galeria, WhatsApp, Instagram)
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {})
    } else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
    }
  }

  async function notMe(photo) {
    await supabase.from('photo_tags').update({ hidden: true }).eq('photo_id', photo.id).eq('participant_id', me.id)
    setOpen(null)
    onChange?.()
  }

  const isMineOpen = open && open.photo_tags.some((tag) => tag.participant_id === me.id && !tag.hidden)

  return (
    <div>
      {trip?.face_recognition && me.photo_consent && <FaceCard data={data} lang={lang} onChange={onChange} />}
      <div className="day-chips">
        <button className={mode === 'mine' ? 'active' : ''} onClick={() => setMode('mine')}>{t(lang, 'my_photos')} ({mine.length})</button>
        <button className={mode === 'all' ? 'active' : ''} onClick={() => setMode('all')}>{t(lang, 'all_photos')} ({photos.length})</button>
      </div>
      {mode === 'mine' && !me.photo_consent ? (
        <div className="card empty">
          <p>{t(lang, 'consent_off')}</p>
          <button className="btn" onClick={() => onUpdateMe({ photo_consent: true })}>{t(lang, 'consent_on')}</button>
        </div>
      ) : list.length === 0 ? (
        <div className="card empty">{t(lang, mode === 'mine' ? 'no_my_photos' : 'no_photos')}</div>
      ) : (
        <div className="photo-grid">
          {list.map((p) => <img key={p.id} src={urls[p.storage_path]} alt="" loading="lazy" onClick={() => setOpen(p)} />)}
        </div>
      )}
      {open && (
        <div className="lightbox" onClick={() => setOpen(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ textAlign: 'center' }}>
            <img src={urls[open.storage_path]} alt="" />
            <div className="actions">
              <button className="btn" onClick={() => download(open)}>{t(lang, 'download')}</button>
              {isMineOpen && <button className="btn secondary" onClick={() => notMe(open)}>{t(lang, 'not_me')}</button>}
              <button className="btn secondary" onClick={() => setOpen(null)}>✕</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
