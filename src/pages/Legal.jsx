import { Link } from 'react-router-dom'
import Logo from '../components/Logo'

const UPDATED = 'dezembro de 2026'

function Shell({ title, children }) {
  return (
    <div className="lp legal">
      <header className="lp-top">
        <Logo />
        <Link className="btn secondary small" to="/">Voltar</Link>
      </header>
      <article className="card legal-body">
        <h1>{title}</h1>
        <p className="muted">Última atualização: {UPDATED}</p>
        {children}
      </article>
      <footer className="lp-footer">
        <span className="muted">Juntly</span>
        <div className="row" style={{ flex: 'none' }}>
          <Link to="/privacidade">Privacidade</Link>
          <Link to="/termos">Termos de uso</Link>
        </div>
      </footer>
    </div>
  )
}

export function Privacy() {
  return (
    <Shell title="Política de privacidade">
      <p>O Juntly é um aplicativo que agências de viagem usam para organizar grupos. Esta página explica quais dados o app guarda e para quê.</p>

      <h2>Quem decide sobre os seus dados</h2>
      <p>
        A agência que organiza a sua viagem é quem decide quais dados pedir e como usá-los. O Juntly fornece a ferramenta e guarda os dados em nome da agência.
        Para corrigir ou apagar os seus dados, fale primeiro com a agência da sua viagem.
      </p>

      <h2>Dados que o app guarda</h2>
      <ul>
        <li><strong>Passageiros:</strong> nome, celular, e-mail (opcional), idioma, grupo ou ônibus, quarto, telefone de contato de emergência e a sua escolha sobre uso de imagem.</li>
        <li><strong>Durante a viagem:</strong> registros de check-in, avisos recebidos, ocorrências anotadas pela equipe e respostas da pesquisa de satisfação.</li>
        <li><strong>Documentos:</strong> o app guarda apenas se você marcou que já tem cada documento (passaporte, visto ou ESTA, seguro). Ele não guarda cópias nem números dos documentos.</li>
        <li><strong>Fotos:</strong> a equipe da agência envia fotos do grupo e marca quem aparece. As marcações são feitas pela equipe.</li>
        <li><strong>Equipe da agência:</strong> e-mail de acesso, nome da agência, logo e cor da marca.</li>
        <li><strong>Pedidos de demonstração:</strong> nome, agência, e-mail, WhatsApp e mensagem que você enviar pela página inicial.</li>
      </ul>

      <h2>Para que usamos</h2>
      <p>Só para operar a viagem: mostrar a agenda, enviar avisos, fazer o check-in, acompanhar documentos, entregar as suas fotos e medir a satisfação do grupo. Não vendemos dados e não os usamos para publicidade.</p>

      <h2>Fotos e uso de imagem</h2>
      <p>
        Ao entrar na viagem você escolhe se autoriza o uso da sua imagem nas fotos do grupo.
        Você pode mudar essa escolha a qualquer momento dentro do app, e a agência deve respeitá-la.
      </p>

      <h2>Onde ficam os dados</h2>
      <p>Os dados ficam em serviços de nuvem contratados pelo Juntly (banco de dados e armazenamento da Supabase e hospedagem da Vercel). Quem acessa é a equipe da agência da sua viagem, e cada passageiro vê só a própria viagem.</p>

      <h2>Por quanto tempo guardamos</h2>
      <p>Enquanto a agência mantiver a viagem no sistema. Ao apagar uma viagem, os dados dela são removidos.</p>

      <h2>Seus direitos</h2>
      <p>Você pode pedir acesso, correção ou exclusão dos seus dados, e retirar o consentimento de uso de imagem. Faça o pedido à agência da sua viagem; ela aciona o Juntly quando necessário.</p>

      <h2>Contato</h2>
      <p>Para falar com o Juntly, use o formulário de <Link to="/#demonstracao">contato da página inicial</Link>.</p>

      <p className="notice">Texto-base preparado para a fase de demonstração. Antes de operar com clientes pagantes, ele deve ser revisado por um advogado, incluindo as regras da LGPD e das leis estaduais dos EUA sobre dados pessoais.</p>
    </Shell>
  )
}

export function Terms() {
  return (
    <Shell title="Termos de uso">
      <p>Ao usar o Juntly você concorda com estes termos.</p>

      <h2>O que é o Juntly</h2>
      <p>Um aplicativo para agências organizarem viagens em grupo e para os passageiros acompanharem a própria viagem.</p>

      <h2>Contas e acesso</h2>
      <ul>
        <li>A equipe da agência entra com um link enviado ao e-mail cadastrado. Cada pessoa é responsável por manter o seu e-mail seguro.</li>
        <li>Passageiros entram com o código ou link da viagem, informando nome e celular.</li>
        <li>A agência é responsável por adicionar à equipe só pessoas autorizadas.</li>
      </ul>

      <h2>Uso adequado</h2>
      <p>Não use o Juntly para enviar conteúdo ilegal, ofensivo ou que viole direitos de outras pessoas, nem para tentar acessar dados de viagens que não são suas.</p>

      <h2>Conteúdo da agência</h2>
      <p>Agenda, avisos, fotos e demais conteúdos são de responsabilidade da agência que os publica. A agência garante que tem o direito de usá-los e que cumpre as regras sobre dados pessoais e uso de imagem.</p>

      <h2>Disponibilidade</h2>
      <p>Fazemos o possível para manter o app no ar, mas ele pode ficar indisponível por manutenção ou por falhas de serviços de terceiros. Informações críticas da viagem, como horários de voo, devem ser conferidas também pelos canais oficiais.</p>

      <h2>Responsabilidade</h2>
      <p>O Juntly é uma ferramenta de organização. A prestação do serviço de viagem (transporte, hospedagem, passeios) é da agência e dos seus fornecedores, não do Juntly.</p>

      <h2>Mudanças</h2>
      <p>Podemos atualizar estes termos. A versão em vigor é sempre a desta página.</p>

      <p className="notice">Texto-base preparado para a fase de demonstração. Antes de operar com clientes pagantes, ele deve ser revisado por um advogado.</p>
    </Shell>
  )
}
