import { useQuery } from '@tanstack/react-query';
import { jsPDF } from 'jspdf';
import { Download, Edit3, ExternalLink, ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { obterEntrevistaAdmissao } from './admissoes-api';

function valueText(value: unknown): string {
  if (value === true) return 'Sim';
  if (value === false) return 'Não';
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
  const text = String(value);
  const labels: Record<string, string> = {
    a_definir: 'A definir',
    nao_informado: 'Não informado',
    nao: 'Não',
    cuidador: 'Cuidador',
    tecnico: 'Técnico de enfermagem',
    enfermeiro: 'Enfermeiro',
    entrevistado: 'Entrevistado',
    aprovado: 'Aprovado',
    em_espera: 'Em espera',
    reprovado: 'Reprovado',
    ativo_escala: 'Ativo na escala',
    inativo: 'Inativo',
  };
  return labels[text] ?? text.replaceAll('_', ' ');
}

function Section({ title, entries }: { title: string; entries: Array<[string, unknown]> }) {
  return (
    <section className="rounded-xl border border-border bg-bg-elevated p-4">
      <h3 className="mb-3 font-semibold text-primary">{title}</h3>
      <dl className="grid gap-x-6 gap-y-3 md:grid-cols-2">
        {entries.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-text-muted">{label}</dt>
            <dd className="mt-0.5 whitespace-pre-wrap text-sm">{valueText(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function generatePdf(data: Awaited<ReturnType<typeof obterEntrevistaAdmissao>>) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 16;
  const width = 178;
  let y = 18;
  const addLine = (label: string, value: unknown, strong = false) => {
    const text = `${label}: ${valueText(value)}`;
    const lines = pdf.splitTextToSize(text, width) as string[];
    if (y + lines.length * 5 > 282) { pdf.addPage(); y = 18; }
    pdf.setFont('helvetica', strong ? 'bold' : 'normal');
    pdf.setFontSize(strong ? 12 : 9);
    pdf.text(lines, margin, y);
    y += lines.length * 5 + (strong ? 2 : 0);
  };
  pdf.setTextColor(31, 75, 71);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text('Quero Cuidar', margin, y);
  y += 7;
  pdf.setFontSize(13);
  pdf.text('Ficha de entrevista de admissão', margin, y);
  y += 10;
  pdf.setTextColor(25, 35, 34);
  addLine('Profissional', data.profissional.nomeCompleto, true);
  addLine('CPF', data.profissional.cpf);
  addLine('Categoria', data.profissional.categoria);
  addLine('Data da entrevista', data.dataEntrevista);
  addLine('Status', data.statusCadastro);
  addLine('Vínculo', data.vinculo);
  y += 3;
  addLine('Dados pessoais', '', true);
  Object.entries(data.profissional).forEach(([key, value]) => addLine(key, value));
  y += 3;
  addLine('Formação, rotina e avaliação técnica', '', true);
  Object.entries(data.respostas).forEach(([key, value]) => addLine(key, value));
  y += 3;
  addLine('Dados sensíveis — uso interno restrito', '', true);
  Object.entries(data.sensiveis).forEach(([key, value]) => addLine(key, value));
  y += 3;
  addLine('Parecer', data.parecerFinal, true);
  addLine('Observações', data.observacoesGerais);
  addLine('Disponibilidade', data.disponibilidadeInformada);
  addLine('Consentimento registrado', data.consentimento);
  pdf.save(`entrevista-${data.profissional.nomeCompleto || 'profissional'}.pdf`);
}

export function EntrevistaAdmissaoDetailPage() {
  const { entrevistaId = '' } = useParams<{ entrevistaId: string }>();
  const query = useQuery({
    queryKey: ['admissoes', 'entrevista', entrevistaId],
    queryFn: () => obterEntrevistaAdmissao(entrevistaId),
    enabled: Boolean(entrevistaId),
  });
  if (query.isLoading) return <p className="p-6">Carregando ficha…</p>;
  if (query.isError || !query.data) return <p className="p-6 text-danger">Não foi possível carregar a ficha.</p>;
  const data = query.data;
  const p = data.profissional;
  const r = data.respostas;
  const s = data.sensiveis;
  return (
    <div className="mx-auto grid max-w-6xl gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link className="text-sm text-primary" to="/empresa/profissionais">← Profissionais da empresa</Link>
          <h2 className="mt-2 text-2xl font-semibold text-primary">{p.nomeCompleto || 'Entrevista em rascunho'}</h2>
          <p className="mt-1 text-sm text-text-muted">{data.situacao === 'finalizada' ? 'Entrevista finalizada' : `Rascunho · etapa ${data.etapaAtual + 1}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link to={`/empresa/entrevistas/${entrevistaId}/editar`}><Edit3 className="size-4" />Editar</Link></Button>
          <Button type="button" onClick={() => generatePdf(data)}><Download className="size-4" />Gerar PDF</Button>
        </div>
      </header>
      <section className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
        <ShieldCheck className="mt-0.5 size-5 shrink-0" />
        <span>Ficha interna e confidencial. Saúde, hábitos, religião e dados familiares têm acesso restrito.</span>
      </section>
      <Section title="Entrevista" entries={[["Data", data.dataEntrevista], ["Entrevistador", data.entrevistadorNome], ["Status", data.statusCadastro], ["Vínculo", data.vinculo], ["Parecer final", data.parecerFinal], ["Consentimento", data.consentimento ? `Registrado em ${data.consentimentoEm ?? data.atualizadoEm}` : 'Não registrado']]} />
      <Section title="Dados pessoais e contato" entries={[["Nome completo", p.nomeCompleto], ["CPF", p.cpf], ["RG", p.rg], ["Nascimento", p.dataNascimento], ["Sexo", p.sexo], ["Categoria", p.categoria], ["Celular", p.celular], ["WhatsApp", p.celularWhatsapp], ["E-mail", p.email], ["Endereço", [p.logradouro, p.numero, p.complemento].filter(Boolean).join(', ')], ["Bairro / cidade", [p.bairro, [p.cidade, p.uf].filter(Boolean).join('/')].filter(Boolean).join(' · ')], ["Mora com", p.moraComQuem]]} />
      <Section title="Formação e experiência" entries={[["Curso de cuidador", r.cursoCuidador], ["Certificado", r.certificadoCuidador], ["Técnico de enfermagem", r.tecnicoEnfermagem], ["COREN", r.numeroCoren], ["Graduação", r.graduacaoDescricao], ["Habilitação", r.habilitacaoTipo], ["Tempo de atuação", r.tempoAtuacaoCuidado], ["Plantões domiciliares", r.plantoesDomiciliares], ["Interesse 12x36", r.turnoInteresse], ["Procedimentos que não realiza", r.procedimentosNaoSabe]]} />
      <Section title="Avaliação técnica" entries={[["Pressão arterial", r.pressaoAferir], ["Aparelho digital", r.pressaoDigital], ["Aparelho analógico", r.pressaoAnalogico], ["PA normal informada", r.pressaoValorNormal], ["Pulso", r.pulsoValorNormal], ["Frequência respiratória", r.frequenciaRespiratoriaValorNormal], ["Temperatura", r.temperaturaValorNormal], ["Saturação", r.saturacaoValorNormal], ["Banho na cadeira", r.banhoCadeira], ["Transferência", r.transferenciaPaciente], ["Comunicar supervisão", r.comunicarSupervisao], ["Chamar SAMU", r.chamarSamu]]} />
      <Section title="Saúde, hábitos e família — restrito" entries={[["Religião", s.religiao], ["Filhos / idades", s.idadesFilhos], ["Bebe", s.bebe], ["Fuma", s.fuma], ["Medicamentos", s.medicamentoDescricao], ["Necessidade especial", s.necessidadeEspecialDescricao], ["Problema de saúde", s.problemaSaudeDescricao], ["Tratamento", s.tratamentoDescricao], ["Altura", s.alturaCm ? `${s.alturaCm} cm` : null]]} />
      <Section title="Parecer e observações" entries={[["Observações gerais", data.observacoesGerais], ["Disponibilidade", data.disponibilidadeInformada]]} />
      <section className="rounded-xl border border-border bg-bg-elevated p-4"><h3 className="mb-3 font-semibold text-primary">Anexos</h3>{data.anexos.length === 0 ? <p className="text-sm text-text-muted">Nenhum anexo enviado.</p> : <ul className="grid gap-2">{data.anexos.map((item) => <li key={item.id}><a className="inline-flex items-center gap-2 text-sm text-primary underline" href={item.url} rel="noreferrer" target="_blank">{item.tipo.replaceAll('_', ' ')}<ExternalLink className="size-3" /></a></li>)}</ul>}</section>
    </div>
  );
}
