import { useEffect, useRef, useState } from 'react'
import { supabase, errMsg, signedPhotoUrls, fetchAll } from '../../../lib/supabase'
import { useSession } from '../../../lib/session'
import { resizeImage } from '../../../lib/image'
import { photoFaces, toVector } from '../../../lib/faces'

function TagPanel({ photo, url, participants, tags, autoIds, onClose, onChanged, onDelete }) {
  const [search, setSearch] = useState('')
  const selected = new Set(tags)
  async function toggle(p) {
    if (selected.has(p.id)) {
      // Acerto automático errado: fica oculto (e não volta ao refazer a selfie). Marcação manual: some.
      if (autoIds.has(p.id)) await supabase.from('photo_tags').update({ hidden: true }).eq('photo_id', photo.id).eq('participant_id', p.id)
      else await supabase.from('photo_tags').delete().eq('photo_id', photo.id).eq('participant_id', p.id)
    } else {
      await supabase.from('photo_tags').upsert(
        { photo_id: photo.id, participant_id: p.id, source: 'manual', hidden: false, distance: null },
        { onConflict: 'photo_id,participant_id' }
      )
    }
    onChanged()
  }
  const list = participants.filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()))
  return (
    <div className="lightbox" onClick={onClose}>
      <div className="card" style={{ maxWidth: 900, width: '100%', maxHeight: '92vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <div style={{ flex: '1 1 340px' }}><img src={url} alt="" style={{ width: '100%', borderRadius: 10 }} /></div>
          <div style={{ flex: '1 1 260px' }}>
            <h3>Quem aparece nesta foto?</h3>
            <p className="muted">A foto vai para "Minhas fotos" de quem você marcar. Só quem autorizou o uso de imagem pode ser marcado.</p>
            <input placeholder="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 8 }} />
            <div style={{ maxHeight: 320, overflow: 'auto' }}>
              {list.map((p) => (
                <label key={p.id} className="check" style={{ padding: '6px 0', opacity: p.photo_consent ? 1 : 0.45 }}>
                  <input type="checkbox" disabled={!p.photo_consent} checked={selected.has(p.id)} onChange={() => toggle(p)} />
                  <span>
                    {p.name}
                    {!p.photo_consent && ' (sem autorização)'}
                    {selected.has(p.id) && autoIds.has(p.id) && <span className="badge accent" style={{ marginLeft: 6 }}>automático</span>}
                  </span>
                </label>
              ))}
            </div>
            <div className="split" style={{ marginTop: 12 }}>
              <button className="btn danger small" onClick={onDelete}>Apagar foto</button>
              <button className="btn small" onClick={onClose}>Pronto</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function FaceSettings({ trip, enrolled, total, onChanged }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const on = Boolean(trip.face_recognition)

  async function setOn(next) {
    if (!next && !confirm('Desligar apaga as selfies (vetores) de todos os participantes e as marcações automáticas desta viagem. As marcações feitas por você continuam. Desligar?')) return
    setBusy(true); setError('')
    const { error } = await supabase.from('trips').update({ face_recognition: next }).eq('id', trip.id)
    setBusy(false)
    if (error) setError(errMsg(error)); else onChanged()
  }

  return (
    <div className="card">
      <div className="split">
        <div style={{ flex: '1 1 320px' }}>
          <h3 style={{ margin: 0 }}>Reconhecimento facial {on && <span className="badge good">ligado</span>}</h3>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            {on
              ? `${enrolled} de ${total} participantes autorizaram o reconhecimento. As fotos de quem autorizou são marcadas sozinhas, e cada pessoa vê só as suas em "Minhas fotos".`
              : 'Desligado. Ao ligar, cada participante pode, se quiser, enviar uma selfie para receber automaticamente só as fotos em que aparece.'}
          </p>
        </div>
        <button className={`btn small ${on ? 'secondary' : ''}`} disabled={busy} onClick={() => setOn(!on)}>{on ? 'Desligar' : 'Ligar'}</button>
      </div>
      <p className="muted" style={{ fontSize: 12, margin: '10px 0 0' }}>
        O rosto é dado biométrico: só entra quem aceitar um aviso próprio, e pode apagar a qualquer momento. A análise roda no navegador, e o sistema guarda apenas números, nunca a selfie.
        Confira as regras que valem para o seu grupo (LGPD e leis estaduais dos EUA) antes de ligar.
      </p>
      {error && <div className="error" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  )
}

export default function Photos({ trip, participants, reloadTrip }) {
  const { session } = useSession()
  const [photos, setPhotos] = useState([])
  const [urls, setUrls] = useState({})
  const [tags, setTags] = useState({}) // photo_id -> [participant_id] (visíveis)
  const [autoTags, setAutoTags] = useState({}) // photo_id -> Set(participant_id) marcados pelo rosto
  const [enrolled, setEnrolled] = useState(0)
  const [open, setOpen] = useState(null)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const busyRef = useRef(false)
  const faceOn = Boolean(trip.face_recognition)

  async function load() {
    const { data } = await fetchAll(() => supabase.from('photos').select('*, photo_tags(participant_id, source, hidden)')
      .eq('trip_id', trip.id).order('created_at', { ascending: false }).order('id'))
    const list = data || []
    setPhotos(list)
    const visible = (p) => p.photo_tags.filter((t) => !t.hidden)
    setTags(Object.fromEntries(list.map((p) => [p.id, visible(p).map((t) => t.participant_id)])))
    setAutoTags(Object.fromEntries(list.map((p) => [p.id, new Set(visible(p).filter((t) => t.source === 'auto').map((t) => t.participant_id))])))
    const missing = list.map((p) => p.storage_path).filter((path) => !urls[path])
    if (missing.length) setUrls({ ...urls, ...(await signedPhotoUrls(missing)) })
  }
  useEffect(() => { load() }, [trip.id, faceOn])

  // A equipe não lê as selfies; conta quem registrou o consentimento facial.
  useEffect(() => { setEnrolled(participants.filter((p) => p.face_consent).length) }, [participants])

  async function analyze(photoId, blob) {
    const faces = await photoFaces(blob)
    await supabase.from('photo_faces').delete().eq('photo_id', photoId)
    if (faces.length) {
      const { error } = await supabase.from('photo_faces').insert(
        faces.map((f) => ({ photo_id: photoId, trip_id: trip.id, descriptor: toVector(f.descriptor), box: f.box }))
      )
      if (error) throw error
    }
    await supabase.from('photos').update({ faces_processed: true }).eq('id', photoId)
  }

  async function upload(e) {
    const files = [...e.target.files]
    e.target.value = ''
    setError('')
    for (let i = 0; i < files.length; i++) {
      setProgress(`Enviando ${i + 1} de ${files.length}…`)
      const blob = await resizeImage(files[i])
      const path = `${trip.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
      const { error: upErr } = await supabase.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' })
      if (upErr) { setError(errMsg(upErr)); break }
      const { data, error } = await supabase.from('photos').insert({ trip_id: trip.id, storage_path: path, uploaded_by: session.user.id }).select('id').single()
      if (error) { setError(errMsg(error)); break }
      if (faceOn) {
        setProgress(`Procurando rostos ${i + 1} de ${files.length}…`)
        try { await analyze(data.id, blob) } catch (err) { setError(`A foto foi enviada, mas não deu para analisar os rostos: ${errMsg(err)}`) }
      }
    }
    setProgress(null)
    load()
  }

  // Fotos enviadas antes de ligar o reconhecimento
  const pending = photos.filter((p) => !p.faces_processed)
  async function processPending() {
    if (busyRef.current) return
    busyRef.current = true
    setError('')
    for (let i = 0; i < pending.length; i++) {
      setProgress(`Analisando fotos ${i + 1} de ${pending.length}…`)
      try {
        const url = urls[pending[i].storage_path] || (await signedPhotoUrls([pending[i].storage_path]))[pending[i].storage_path]
        const blob = await fetch(url).then((r) => r.blob())
        await analyze(pending[i].id, blob)
      } catch (err) { setError(errMsg(err)); break }
    }
    busyRef.current = false
    setProgress(null)
    load()
  }

  async function remove(photo) {
    if (!confirm('Apagar esta foto da galeria?')) return
    await supabase.storage.from('photos').remove([photo.storage_path])
    await supabase.from('photos').delete().eq('id', photo.id)
    setOpen(null); load()
  }

  const untagged = photos.filter((p) => !tags[p.id]?.length).length
  const current = photos.find((p) => p.id === open)

  return (
    <div className="stack">
      <FaceSettings trip={trip} enrolled={enrolled} total={participants.length} onChanged={() => { reloadTrip?.() }} />
      <div className="card split">
        <div>
          <h3 style={{ margin: 0 }}>Galeria do grupo</h3>
          <div className="muted">{photos.length} fotos · {untagged} sem ninguém marcado</div>
        </div>
        <div className="row" style={{ flex: 'none' }}>
          {faceOn && pending.length > 0 && !progress && (
            <button className="btn secondary" onClick={processPending}>Analisar {pending.length} foto{pending.length > 1 ? 's' : ''} antigas</button>
          )}
          <label className="btn" style={{ margin: 0 }}>
            {progress || 'Enviar fotos'}
            <input type="file" accept="image/*" multiple onChange={upload} hidden disabled={Boolean(progress)} />
          </label>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {photos.length === 0 ? (
        <div className="card empty">Envie as fotos do fotógrafo ou da equipe. {faceOn ? 'Quem enviou a selfie é marcado sozinho; confira e corrija tocando na foto.' : 'Depois toque em cada foto para marcar quem aparece.'}</div>
      ) : (
        <div className="photo-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
          {photos.map((p) => (
            <div key={p.id} style={{ position: 'relative' }}>
              <img src={urls[p.storage_path]} alt="" loading="lazy" onClick={() => setOpen(p.id)} />
              {tags[p.id]?.length > 0 && <span className="badge good" style={{ position: 'absolute', left: 6, bottom: 6 }}>{tags[p.id].length}</span>}
            </div>
          ))}
        </div>
      )}
      {current && (
        <TagPanel photo={current} url={urls[current.storage_path]} participants={participants}
          tags={tags[current.id] || []} autoIds={autoTags[current.id] || new Set()}
          onClose={() => setOpen(null)} onChanged={load} onDelete={() => remove(current)} />
      )}
    </div>
  )
}
