import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageLayout } from '../components/PageLayout';

export type LegalDocType = 'termos' | 'privacidade' | 'reembolso';

interface LegalPageProps {
  doc: LegalDocType;
}

const DOC_VERSION = '2026-12-20';

const LegalPage: React.FC<LegalPageProps> = ({ doc }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const titles: Record<LegalDocType, string> = {
    termos: 'Termos de Uso e Condições',
    privacidade: 'Política de Privacidade (LGPD)',
    reembolso: 'Cancelamento e Reembolso (CDC)',
  };

  const header = (
    <header className="bg-white/90 dark:bg-background-dark/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 w-full h-16 lg:h-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Voltar"
          className="inline-flex items-center gap-1.5 px-3 py-2 -ml-2 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <span className="material-symbols-outlined text-xl" aria-hidden="true">
            arrow_back
          </span>
          <span>Voltar</span>
        </button>

        <Link
          to="/"
          className="inline-flex items-center h-8 sm:h-9 px-2 py-1 rounded-xl bg-[#1C1D21] dark:bg-transparent dark:px-0 dark:py-0 shrink-0"
          aria-label="Ir para página inicial"
        >
          <img src="/logo.svg" alt="MedStudium" className="h-full w-auto object-contain" />
        </Link>

        <div className="w-16" aria-hidden="true" />
      </div>
    </header>
  );

  return (
    <PageLayout header={header}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-16 text-slate-800 dark:text-slate-200">
        {/* Navegação entre documentos legais */}
        <nav aria-label="Documentos legais" className="flex flex-wrap gap-2 mb-8">
          <Link
            to="/termos"
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
              doc === 'termos'
                ? 'bg-primary text-white border-primary'
                : 'bg-white dark:bg-surface-dark border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary/50'
            }`}
          >
            Termos de Uso
          </Link>
          <Link
            to="/privacidade"
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
              doc === 'privacidade'
                ? 'bg-primary text-white border-primary'
                : 'bg-white dark:bg-surface-dark border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary/50'
            }`}
          >
            Privacidade (LGPD)
          </Link>
          <Link
            to="/reembolso"
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
              doc === 'reembolso'
                ? 'bg-primary text-white border-primary'
                : 'bg-white dark:bg-surface-dark border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary/50'
            }`}
          >
            Cancelamento e Reembolso
          </Link>
        </nav>

        <article className="bg-white dark:bg-surface-dark rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-10 space-y-6 leading-relaxed">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {titles[doc]}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              Versão do documento: <strong>{DOC_VERSION}</strong> • Última atualização: 20 de dezembro de 2026
            </p>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 text-sm text-amber-900 dark:text-amber-100">
            <strong>Aviso importante (CFM Res. nº 2.454/2026):</strong> O MedStudium é uma plataforma{' '}
            <strong>exclusivamente educacional</strong> de apoio à organização de estudos para residência médica.
            Não substitui orientação médica, diagnóstico, prescrição, conduta clínica ou diretrizes oficiais.
            Não insira dados pessoais ou clínicos identificáveis de pacientes em nenhum campo ou recurso de IA.
          </div>

          {doc === 'termos' && (
            <div className="space-y-6 text-sm sm:text-base text-slate-700 dark:text-slate-300 max-w-prose">
              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">1. Identificação do Fornecedor</h2>
                <p>
                  Este serviço é operado por <strong>[RAZÃO SOCIAL]</strong>, inscrita no CNPJ sob o nº{' '}
                  <strong>[CNPJ]</strong>, com sede em <strong>[ENDEREÇO]</strong>, contato de suporte em{' '}
                  <strong>[E-MAIL SUPORTE]</strong> e canal de privacidade em <strong>[E-MAIL DPO/PRIVACIDADE]</strong>.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">2. Objeto e Aceitação</h2>
                <p>
                  O MedStudium oferece ferramentas digitais de planejamento de estudos, controle de temas e repetição
                  espaçada (SRS). Ao criar uma conta ou utilizar a plataforma, você concorda com estes Termos e com a{' '}
                  <Link to="/privacidade" className="text-primary-dark dark:text-primary-light font-semibold hover:underline">
                    Política de Privacidade
                  </Link>
                  .
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">3. Conta e Segurança</h2>
                <p>
                  Você é responsável por manter a confidencialidade das credenciais de acesso e pelas atividades
                  realizadas em sua conta. Em caso de uso indevido ou suspeita de comprometimento, contate imediatamente{' '}
                  <strong>[E-MAIL SUPORTE]</strong>.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">4. Planos, Pagamentos e Escopo do Plano Vitalício</h2>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Plano Gratuito:</strong> permite organizar até 10 temas ativos, com recursos básicos.
                  </li>
                  <li>
                    <strong>Plano Mensal:</strong> assinatura recorrente mensal, processada via Stripe, renovada
                    automaticamente até cancelamento.
                  </li>
                  <li>
                    <strong>Plano Vitalício:</strong> pagamento único que garante acesso aos recursos do plano enquanto
                    a plataforma MedStudium estiver em operação. Em eventual descontinuação futura do serviço, será
                    garantido aviso prévio razoável e ferramenta para exportação integral dos dados do usuário.
                  </li>
                </ul>
                <p>
                  Regras de cancelamento e direito de arrependimento (7 dias) constam na{' '}
                  <Link to="/reembolso" className="text-primary-dark dark:text-primary-light font-semibold hover:underline">
                    Política de Cancelamento e Reembolso
                  </Link>
                  .
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">5. Propriedade Intelectual (Lei 9.610/1998)</h2>
                <p>
                  A marca, código-fonte, layout e materiais próprios do MedStudium pertencem ao fornecedor. Você
                  mantém titularidade sobre as anotações e nomes de temas pessoais cadastrados. É proibido publicar ou
                  inserir bancos de questões comerciais, apostilas ou materiais protegidos por direitos autorais de
                  terceiros sem a devida licença.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">6. Recursos de Inteligência Artificial (quando disponíveis)</h2>
                <p>
                  Funcionalidades baseadas em IA têm caráter estritamente auxiliar e educacional, podendo conter
                  imprecisões. O usuário deve sempre validar informações médicas em diretrizes e fontes oficiais e é
                  vedado o envio de dados sensíveis ou identificáveis de pacientes.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">7. Legislação Aplicável e Foro</h2>
                <p>
                  Estes Termos são regidos pelas leis da República Federativa do Brasil, garantindo-se ao consumidor o
                  foro de seu domicílio quando aplicável o Código de Defesa do Consumidor.
                </p>
              </section>
            </div>
          )}

          {doc === 'privacidade' && (
            <div className="space-y-6 text-sm sm:text-base text-slate-700 dark:text-slate-300 max-w-prose">
              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">1. Controlador e Canal do Titular</h2>
                <p>
                  Controlador: <strong>[RAZÃO SOCIAL]</strong> — CNPJ <strong>[CNPJ]</strong> —{' '}
                  <strong>[ENDEREÇO]</strong>. Canal de atendimento ao titular / Encarregado (LGPD Art. 41 ou canal
                  simplificado Res. CD/ANPD nº 2/2022): <strong>[E-MAIL DPO/PRIVACIDADE]</strong>.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">2. Dados Coletados e Finalidades</h2>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Cadastro e perfil:</strong> nome, e-mail, sexo (opcional, para saudação), data da prova,
                    grandes áreas e disponibilidade semanal.
                  </li>
                  <li>
                    <strong>Uso e aprendizagem:</strong> temas cadastrados, histórico de revisões, acertos, dificuldade
                    e autoavaliações.
                  </li>
                  <li>
                    <strong>Consentimentos:</strong> versão dos documentos aceitos, data/hora e origem do aceite.
                  </li>
                  <li>
                    <strong>Assinatura e cobrança:</strong> status do plano e identificadores de transação processados
                    pela Stripe (não armazenamos dados completos de cartão de crédito).
                  </li>
                  <li>
                    <strong>Registros de acesso:</strong> data/hora, IP e metadados técnicos de segurança (Marco Civil
                    da Internet).
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">3. Bases Legais (LGPD Art. 7º)</h2>
                <p>
                  Tratamos dados pessoais com fundamento na <strong>execução de contrato</strong> (entrega da conta,
                  SRS e assinatura), <strong>cumprimento de obrigação legal</strong> (Marco Civil e obrigações fiscais),{' '}
                  <strong>legítimo interesse</strong> (segurança e prevenção a fraudes) e <strong>consentimento</strong>{' '}
                  quando especificamente solicitado.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">4. Suboperadores e Transferência Internacional</h2>
                <p>
                  Para operar o serviço, podemos compartilhar dados estritamente necessários com provedores de
                  infraestrutura (sujeitos a salvaguardas contratuais e Res. CD/ANPD nº 19/2024):
                </p>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="p-3 font-bold">Operador</th>
                        <th className="p-3 font-bold">Finalidade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr>
                        <td className="p-3 font-semibold">Supabase</td>
                        <td className="p-3">Autenticação, banco de dados e Edge Functions</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-semibold">Stripe</td>
                        <td className="p-3">Processamento de pagamentos e gestão de assinaturas</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-semibold">Vercel</td>
                        <td className="p-3">Hospedagem da aplicação web e logs de borda</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-semibold">Google (Gemini API)</td>
                        <td className="p-3">Recursos opcionais de apoio educacional por IA (quando habilitados)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">5. Retenção e Modo Local</h2>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Registros de acesso a aplicações:</strong> mantidos sob sigilo pelo prazo mínimo legal de{' '}
                    <strong>6 meses</strong> (Lei 12.965/2014, art. 15).
                  </li>
                  <li>
                    <strong>Registros financeiros e fiscais:</strong> mantidos pelo prazo legal aplicável após exclusão
                    da conta (LGPD art. 16, I).
                  </li>
                  <li>
                    <strong>Modo Local:</strong> quando utilizado em ambiente local sem conexão ao Supabase, seus dados
                    ficam armazenados apenas no <code>localStorage</code> do seu próprio navegador.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">6. Seus Direitos (LGPD Art. 18)</h2>
                <p>
                  Você pode solicitar confirmação de tratamento, acesso, correção, portabilidade/exportação (em JSON),
                  eliminação de dados e revogação de consentimento diretamente na tela de{' '}
                  <strong>Configurações → Privacidade &amp; Dados</strong> ou pelo e-mail{' '}
                  <strong>[E-MAIL DPO/PRIVACIDADE]</strong>. A exportação de dados é gratuita em todos os planos.
                </p>
              </section>
            </div>
          )}

          {doc === 'reembolso' && (
            <div className="space-y-6 text-sm sm:text-base text-slate-700 dark:text-slate-300 max-w-prose">
              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  1. Direito de Arrependimento (7 dias — CDC Art. 49)
                </h2>
                <p>
                  Conforme o Código de Defesa do Consumidor (art. 49) e o Decreto nº 7.962/2013 (art. 5º), você pode
                  desistir de qualquer contratação paga (<strong>Plano Mensal</strong> ou{' '}
                  <strong>Plano Vitalício</strong>) em até <strong>7 dias corridos</strong> contados da confirmação do
                  pagamento, sem necessidade de justificativa, com <strong>reembolso integral</strong>.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">2. Como Solicitar Reembolso ou Arrependimento</h2>
                <p>
                  Envie sua solicitação pela própria área de contato/suporte ou para{' '}
                  <strong>[E-MAIL SUPORTE]</strong> informando o e-mail da conta e a data do pagamento. Você receberá
                  confirmação imediata de recebimento e resposta conclusiva em até <strong>5 dias úteis</strong>{' '}
                  (Decreto nº 7.962/2013, art. 4º).
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  3. Cancelamento do Plano Mensal (após 7 dias)
                </h2>
                <p>
                  A assinatura mensal possui renovação automática, mas pode ser cancelada a qualquer momento sem multa
                  em <strong>Configurações → Meu Plano</strong> ou no Portal do Cliente Stripe. O cancelamento impede
                  cobranças futuras e mantém seu acesso Premium até o final do ciclo já pago.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">4. Estorno e Prazos Bancários</h2>
                <p>
                  Após processado o reembolso via Stripe, o prazo de efetivação na fatura ou extrato depende da
                  operadora do cartão ou instituição financeira utilizada.
                </p>
              </section>
            </div>
          )}
        </article>
      </div>
    </PageLayout>
  );
};

export default LegalPage;
