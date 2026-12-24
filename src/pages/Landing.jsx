import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'

const SPECS = [
  ['Agenda ao vivo', 'Mudou o horário? Aparece na hora no celular de todos, com o que está acontecendo agora e o botão de rota.'],
  ['Avisos por grupo', 'Um aviso urgente só para o ônibus 14, ou para o hotel inteiro. Quem não é do grupo não recebe.'],
  ['Check-in por QR, até sem internet', 'O coordenador lê o QR do passageiro e vê na hora quem falta, com botão de ligar.'],
  ['Documentos', 'Passaporte, visto ou ESTA, seguro: cada um marca o que já tem e você vê o quadro de pendências.'],
  ['Guia e pesquisa', 'O guia da viagem abre offline. No último dia, a pesquisa de satisfação entrega nota média e NPS.'],
  ['Três idiomas', 'O app do passageiro funciona em português, inglês e espanhol, com a logo e a cor da sua agência.']
]

const BOARD = [
  { name: 'Ônibus 1', total: 50, start: 50 },
  { name: 'Ônibus 2', total: 50, start: 44 },
  { name: 'Ônibus 3', total: 48, start: 31 },
  { name: 'Ônibus 4', total: 50, start: 38 },
  { name: 'Ônibus 5', total: 46, start: 12 },
  { name: 'Ônibus 6', total: 50, start: 0 },
  { name: 'Hotel A', total: 120, start: 97 },
  { name: 'Hotel B', total: 90, start: 41 }
]

// Painel de exemplo: os números sobem sozinhos, como no check-in de verdade
function LiveBoard() {
  const [counts, setCounts] = useState(() => BOARD.map((g) => g.start))
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (reduce) return undefined
    let i = 0
    const id = setInterval(() => {
      i += 1
      setCounts((c) => {
        const n = [...c]
        const k = (i * 5 + 3) % BOARD.length
        if (n[k] < BOARD[k].total) n[k] += 1
        else n[(k + 1) % BOARD.length] = Math.min(BOARD[(k + 1) % BOARD.length].total, n[(k + 1) % BOARD.length] + 1)
        return n
      })
    }, 900)
    return () => clearInterval(id)
  }, [reduce])
  const present = counts.reduce((a, b) => a + b, 0)
  const total = BOARD.reduce((a, g) => a + g.total, 0)
  return (
    <figure className="lx-board" aria-label="Exemplo do painel de presença por grupo, com dados fictícios">
      <div className="lx-board-head">
        <strong>Embarque · jantar de gala</strong>
        <span>{present}/{total} presentes</span>
      </div>
      <ul>
        {BOARD.map((g, i) => {
          const left = g.total - counts[i]
          const state = left === 0 ? 'full' : counts[i] === 0 ? 'none' : 'part'
          return (
            <li key={g.name} className={`lx-row ${state}`}>
              <span className="lx-row-name">{g.name}</span>
              <span className="lx-bar"><i style={{ width: `${(counts[i] / g.total) * 100}%` }} /></span>
              <span className="lx-row-num">{left === 0 ? 'completo' : `faltam ${left}`}</span>
            </li>
          )
        })}
      </ul>
      <figcaption>Exemplo com dados fictícios</figcaption>
    </figure>
  )
}

// Celular de exemplo: o que o passageiro do ônibus 14 vê
function PhoneAgenda() {
  return (
    <div className="lx-phone" role="img" aria-label="Tela de agenda no celular do passageiro, com itens para todos e itens só para o ônibus 14">
      <div className="lx-phone-top"><span>Ana Costa</span><b>Ônibus 14</b><b>Hotel B</b></div>
      <div className="lx-ev now"><time>18:30</time><div><strong>Embarque para o jantar</strong><small>Saguão do hotel · só Ônibus 14</small></div></div>
      <div className="lx-ev"><time>19:15</time><div><strong>Jantar de gala</strong><small>Salão principal · todos</small></div></div>
      <div className="lx-ev"><time>22:30</time><div><strong>Retorno aos hotéis</strong><small>Mesmo ônibus da ida · só Ônibus 14</small></div></div>
      <div className="lx-ev"><time>Sáb 08:00</time><div><strong>Café e traslado ao parque</strong><small>Todos</small></div></div>
    </div>
  )
}

function PhotoMock() {
  const tiles = ['castelo', 'nyponte', 'torres', 'chicago', 'portao', 'nyparque']
  return (
    <div className="lx-photos" role="img" aria-label="Galeria com as fotos da própria pessoa">
      <div className="lx-tabs"><b>Minhas fotos 14</b><span>Todas 312</span></div>
      <div className="lx-tiles">{tiles.map((t) => <img key={t} src={`/fotos/${t}.jpg`} alt="" width="400" height="400" loading="lazy" />)}</div>
    </div>
  )
}

const STEPS = [
  ['Crie a viagem', 'Importe a lista por planilha, com colunas de ônibus, hotel e turma.'],
  ['Compartilhe o link ou o QR', 'O passageiro entra com nome e celular. Sem baixar app, sem senha.'],
  ['Acompanhe no painel', 'Presença, documentos, avisos e fotos num lugar só.']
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
      <div className="lx-form">
        <h2>Recebemos o seu pedido</h2>
        <p>Obrigado! Entramos em contato em breve pelo e-mail informado para combinar a demonstração.</p>
      </div>
    )
  }

  return (
    <form className="lx-form" onSubmit={submit}>
      <h3>Peça a demonstração</h3>
            {error && <div className="error">{error}</div>}
      <div className="lx-two">
        <div className="field"><label htmlFor="lp-name">Seu nome</label><input id="lp-name" required minLength={2} maxLength={120} value={form.name} onChange={set('name')} autoComplete="name" /></div>
        <div className="field"><label htmlFor="lp-agency">Agência ou empresa</label><input id="lp-agency" required minLength={2} maxLength={160} value={form.agency} onChange={set('agency')} autoComplete="organization" /></div>
      </div>
      <div className="lx-two">
        <div className="field"><label htmlFor="lp-email">E-mail</label><input id="lp-email" type="email" required maxLength={200} value={form.email} onChange={set('email')} autoComplete="email" /></div>
        <div className="field"><label htmlFor="lp-phone">WhatsApp (opcional)</label><input id="lp-phone" type="tel" maxLength={40} value={form.phone} onChange={set('phone')} autoComplete="tel" /></div>
      </div>
      <div className="field">
        <label htmlFor="lp-msg">Como você leva grupos hoje? (opcional)</label>
        <textarea id="lp-msg" maxLength={1000} value={form.message} onChange={set('message')} placeholder="Tamanho dos grupos, destinos, o que mais dá trabalho…" />
      </div>
      <input className="lx-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={form.website} onChange={set('website')} />
      <button className="lx-btn block" disabled={state === 'busy'}>{state === 'busy' ? 'Enviando…' : 'Pedir demonstração'}</button>
    </form>
  )
}

export default function Landing() {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])
  return (
    <div className="lx">
      <header className="lx-top">
        <Logo />
        <nav>
          <Link className="lx-link" to="/login">Entrar</Link>
          <a className="lx-btn small" href="#demonstracao">Pedir demonstração</a>
        </nav>
      </header>

      <section className="lx-hero">
        <div className="lx-hero-copy">
          <h1>Todo mundo no ônibus certo, na hora certa.</h1>
          <p>
            Agenda, avisos e check-in por grupo para agências que levam centenas de pessoas.
            O passageiro abre um link e pronto, sem baixar nada.
          </p>
          <div className="lx-cta">
            <a className="lx-btn" href="#demonstracao">Pedir demonstração</a>
            <Link className="lx-btn ghost" to="/j">Tenho um código de viagem</Link>
          </div>
        </div>
        <LiveBoard />
      </section>

      <section className="lx-split">
        <div>
          <h2>Cada pessoa vê só o que é dela</h2>
          <p>
            Ônibus, hotel e turma ao mesmo tempo. Você marca o item da agenda ou o aviso para um grupo,
            e só quem está nele recebe. Acabou o grupo de WhatsApp com 800 pessoas e uma mensagem importante perdida no meio.
          </p>
        </div>
        <PhoneAgenda />
      </section>

      <section className="lx-photos-band">
        <div className="lx-split flip">
          <PhotoMock />
          <div>
            <h2>Cada um recebe as suas fotos</h2>
            <p>
              A equipe sobe as fotos do grupo e cada pessoa vê só aquelas em que aparece, em vez de procurar entre centenas.
              O reconhecimento por selfie é opcional, desligado por padrão e só funciona com a autorização de cada participante.
            </p>
          </div>
        </div>
      </section>

      <section className="lx-specs">
        <h2>O que vem pronto</h2>
        <dl>
          {SPECS.map(([t, d]) => (
            <div key={t}><dt>{t}</dt><dd>{d}</dd></div>
          ))}
        </dl>
      </section>

      <section className="lx-steps">
        <h2>Como começar</h2>
        <ol>
          {STEPS.map(([t, d]) => <li key={t}><strong>{t}</strong><span>{d}</span></li>)}
        </ol>
      </section>

      <section className="lx-demo" id="demonstracao">
        <div>
          <h2>Veja com uma viagem de exemplo</h2>
          <p>Mostramos o painel e o app do passageiro com um grupo fictício e criamos o acesso da sua agência.</p>
        </div>
        <AccessForm />
      </section>

      <footer className="lx-footer">
        <Logo />
        <nav>
          <Link to="/privacidade">Privacidade</Link>
          <Link to="/termos">Termos de uso</Link>
          <Link to="/login">Sou da agência</Link>
        </nav>
      </footer>
    </div>
  )
}
