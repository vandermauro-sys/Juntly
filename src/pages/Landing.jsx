import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'

const FEATURES = [
  { title: 'Agenda ao vivo', text: 'Cada mudança aparece na hora no celular do grupo, com o destaque do que está acontecendo agora e o botão de rota.' },
  { title: 'Avisos que chegam', text: 'Para todo o grupo ou só para um ônibus, com marcação de urgente. Sem depender de grupo de WhatsApp.' },
  { title: 'Check-in por QR', text: 'O coordenador lê o QR do passageiro e vê quem falta, com botão de ligar. Funciona até sem internet.' },
  { title: 'Documentos em dia', text: 'Passaporte, visto ou ESTA, seguro: o passageiro marca o que já tem e você vê o quadro de pendências.' },
  { title: 'Fotos de cada um', text: 'A equipe sobe as fotos do grupo e marca quem aparece. Cada pessoa recebe as suas no celular.' },
  { title: 'Guia e pesquisa', text: 'O guia da viagem funciona offline e, no último dia, a pesquisa de satisfação entrega nota média e NPS.' }
]

const STEPS = [
  { n: '1', title: 'Crie a viagem', text: 'Importe a lista de passageiros por planilha ou cadastre um a um.' },
  { n: '2', title: 'Compartilhe o link ou o QR', text: 'O passageiro entra só com nome e celular, sem baixar app nem criar senha.' },
  { n: '3', title: 'Acompanhe tudo', text: 'Agenda, avisos, check-in, documentos e fotos num painel só.' }
]

function AccessForm() {
  const [form, setForm] = useState({ name: '', agency: '', email: '', phone: '', message: '', website: '' })
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (form.website) { setState('done'); return } // campo-isca: robôs preenchem
    setState('busy'); setError('')
    const { error } = await supabase.from('access_requests').insert({
      name: form.name.trim(),
      agency: form.agency.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      message: form.message.trim() || null
    })
    if (error) { setState('idle'); setError('Não foi possível enviar agora. Tente de novo em instantes.') }
    else setState('done')
  }

  if (state === 'done') {
    return (
      <div className="card lp-form">
        <h2>Recebemos o seu pedido</h2>
        <p>Obrigado! Entramos em contato em breve pelo e-mail informado para combinar a demonstração.</p>
      </div>
    )
  }

  return (
    <form className="card lp-form" onSubmit={submit}>
      <h2>Peça uma demonstração</h2>
      <p className="muted">Mostramos o app com uma viagem de exemplo e criamos o acesso da sua agência.</p>
      {error && <div className="error">{error}</div>}
      <div className="row">
        <div className="field"><label htmlFor="lp-name">Seu nome</label><input id="lp-name" required minLength={2} maxLength={120} value={form.name} onChange={set('name')} autoComplete="name" /></div>
        <div className="field"><label htmlFor="lp-agency">Agência ou empresa</label><input id="lp-agency" required minLength={2} maxLength={160} value={form.agency} onChange={set('agency')} autoComplete="organization" /></div>
      </div>
      <div className="row">
        <div className="field"><label htmlFor="lp-email">E-mail</label><input id="lp-email" type="email" required maxLength={200} value={form.email} onChange={set('email')} autoComplete="email" /></div>
        <div className="field"><label htmlFor="lp-phone">WhatsApp (opcional)</label><input id="lp-phone" type="tel" maxLength={40} value={form.phone} onChange={set('phone')} autoComplete="tel" /></div>
      </div>
      <div className="field">
        <label htmlFor="lp-msg">Como você leva grupos hoje? (opcional)</label>
        <textarea id="lp-msg" maxLength={1000} value={form.message} onChange={set('message')} placeholder="Tamanho dos grupos, destinos, o que mais dá trabalho…" />
      </div>
      <input className="lp-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={form.website} onChange={set('website')} />
      <button className="btn block" disabled={state === 'busy'}>{state === 'busy' ? 'Enviando…' : 'Pedir demonstração'}</button>
    </form>
  )
}

export default function Landing() {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])
  return (
    <div className="lp">
      <header className="lp-top">
        <Logo />
        <nav className="row" style={{ flex: 'none', alignItems: 'center' }}>
          <a className="btn ghost" href="#demonstracao">Pedir demonstração</a>
          <Link className="btn secondary small" to="/login">Entrar</Link>
        </nav>
      </header>

      <section className="lp-hero">
        <span className="badge accent">Para agências que levam grupos</span>
        <h1>Viaje junto, volte com tudo.</h1>
        <p className="lp-lead">
          O Juntly reúne agenda, avisos, check-in, documentos e fotos do seu grupo num app que o passageiro abre com um link.
          Menos planilha, menos mensagem perdida, mais tempo para a viagem.
        </p>
        <div className="row lp-cta" style={{ flex: 'none' }}>
          <a className="btn" href="#demonstracao">Pedir demonstração</a>
          <Link className="btn secondary" to="/j">Tenho um código de viagem</Link>
        </div>
      </section>

      <section className="lp-section">
        <h2>Como funciona</h2>
        <div className="lp-grid three">
          {STEPS.map((s) => (
            <div className="card" key={s.n}>
              <div className="lp-step">{s.n}</div>
              <h3>{s.title}</h3>
              <p className="muted" style={{ fontSize: 14 }}>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section">
        <h2>Tudo o que o grupo precisa, no celular</h2>
        <div className="lp-grid">
          {FEATURES.map((f) => (
            <div className="card" key={f.title}>
              <h3>{f.title}</h3>
              <p className="muted" style={{ fontSize: 14, marginBottom: 0 }}>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section lp-band">
        <h2>Feito para viagens corporativas, de incentivo e missões empresariais</h2>
        <p className="lp-lead">
          O app do passageiro funciona em português, inglês e espanhol, instala como aplicativo no celular e abre a última versão salva mesmo sem sinal.
          O painel da agência tem papéis para dono, administrador e coordenador, com a sua logo e a cor da sua marca.
        </p>
      </section>

      <section className="lp-section" id="demonstracao">
        <AccessForm />
      </section>

      <footer className="lp-footer">
        <Logo />
        <div className="row" style={{ flex: 'none' }}>
          <Link to="/privacidade">Privacidade</Link>
          <Link to="/termos">Termos de uso</Link>
          <Link to="/login">Sou da agência</Link>
        </div>
      </footer>
    </div>
  )
}
