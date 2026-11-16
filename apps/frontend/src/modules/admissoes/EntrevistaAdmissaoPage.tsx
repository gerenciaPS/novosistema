/* eslint-disable complexity, max-lines */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FinalizarEntrevistaAdmissaoBodySchema,
  SalvarEntrevistaAdmissaoBodySchema,
  type SalvarEntrevistaAdmissaoBody,
  type TipoAnexoEntrevista,
} from '@quero-cuidar/shared';
import { ArrowLeft, ArrowRight, Check, FileUp, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  criarEntrevistaAdmissao,
  enviarAnexoEntrevista,
  finalizarEntrevistaAdmissao,
  listarEntrevistadoresAdmissao,
  obterEntrevistaAdmissao,
  salvarEntrevistaAdmissao,
} from './admissoes-api';

const steps = [
  'Entrevista',
  'Documentos',
  'Qualificação',
  'Dados pessoais',
  'Contato',
  'Família e rotina',
  'Saúde e hábitos',
  'Experiência',
  'Avaliação técnica',
  'Parecer',
];

const inputClass =
  'min-h-10 w-full rounded-lg border border-border bg-bg-elevated px-3 text-sm outline-none focus:border-primary';
const areaClass = `${inputClass} min-h-24 py-2`;

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

function emptyForm(interviewerId: string): SalvarEntrevistaAdmissaoBody {
  return SalvarEntrevistaAdmissaoBodySchema.parse({
    entrevistadorId: interviewerId,
    dataEntrevista: today(),
  });
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      <span>{label}{required && <span className="text-danger"> *</span>}</span>
      {children}
    </label>
  );
}

function YesNo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex gap-2">
        {[true, false].map((option) => (
          <button
            className={`min-h-9 rounded-lg border px-4 text-sm ${
              value === option ? 'border-primary bg-primary-100 font-semibold text-primary' : 'border-border'
            }`}
            key={String(option)}
            type="button"
            onClick={() => onChange(option)}
          >
            {option ? 'Sim' : 'Não'}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ageFromDate(date?: string) {
  if (!date) return null;
  const birth = new Date(`${date}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const current = new Date();
  let age = current.getFullYear() - birth.getFullYear();
  if (
    current.getMonth() < birth.getMonth() ||
    (current.getMonth() === birth.getMonth() && current.getDate() < birth.getDate())
  ) age -= 1;
  return age;
}

function DocumentStep({
  entrevistaId,
  onUpload,
  uploading,
}: {
  entrevistaId: string | null;
  onUpload: (tipo: TipoAnexoEntrevista, file: File) => void;
  uploading: boolean;
}) {
  const options: Array<[TipoAnexoEntrevista, string, string]> = [
    ['foto_perfil', 'Foto do profissional', 'Opcional: câmera ou galeria'],
    ['ficha_papel', 'Ficha de papel', 'Uma ou mais páginas para consulta'],
    ['certificado_curso', 'Certificado do curso', 'Opcional'],
    ['documento_foto', 'Documento com foto', 'Opcional'],
    ['comprovante_endereco', 'Comprovante de endereço', 'Opcional'],
    ['cartao_cnpj', 'Cartão CNPJ', 'Opcional para MEI'],
  ];
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {!entrevistaId && (
        <p className="md:col-span-2 rounded-lg bg-warning/10 p-3 text-sm text-warning">
          Salve o rascunho antes de anexar arquivos.
        </p>
      )}
      {options.map(([type, label, description]) => (
        <label className="cursor-pointer rounded-xl border border-dashed border-border p-4 hover:border-primary" key={type}>
          <span className="flex items-center gap-2 font-semibold"><FileUp className="size-4" />{label}</span>
          <span className="mt-1 block text-xs text-text-muted">{description}</span>
          <input
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            disabled={!entrevistaId || uploading}
            type="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(type, file);
              event.target.value = '';
            }}
          />
        </label>
      ))}
    </div>
  );
}

function StepContent({
  form,
  step,
  setForm,
  interviewers,
  entrevistaId,
  onUpload,
  uploading,
}: {
  form: SalvarEntrevistaAdmissaoBody;
  step: number;
  setForm: (update: (current: SalvarEntrevistaAdmissaoBody) => SalvarEntrevistaAdmissaoBody) => void;
  interviewers: Array<{ id: string; nome: string }>;
  entrevistaId: string | null;
  onUpload: (tipo: TipoAnexoEntrevista, file: File) => void;
  uploading: boolean;
}) {
  const p = form.profissional;
  const r = form.respostas;
  const s = form.sensiveis;
  const setP = (values: Partial<typeof p>) => setForm((current) => ({ ...current, profissional: { ...current.profissional, ...values } }));
  const setR = (values: Partial<typeof r>) => setForm((current) => ({ ...current, respostas: { ...current.respostas, ...values } }));
  const setS = (values: Partial<typeof s>) => setForm((current) => ({ ...current, sensiveis: { ...current.sensiveis, ...values } }));

  if (step === 0) return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field label="Entrevistador(a)" required>
        <select className={inputClass} value={form.entrevistadorId} onChange={(e) => setForm((c) => ({ ...c, entrevistadorId: e.target.value }))}>
          {interviewers.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
        </select>
      </Field>
      <Field label="Data da entrevista" required><input className={inputClass} type="date" value={form.dataEntrevista} onChange={(e) => setForm((c) => ({ ...c, dataEntrevista: e.target.value }))} /></Field>
      <Field label="Status do cadastro" required>
        <select className={inputClass} value={form.statusCadastro} onChange={(e) => setForm((c) => ({ ...c, statusCadastro: e.target.value as typeof c.statusCadastro }))}>
          <option value="entrevistado">Entrevistado</option><option value="aprovado">Aprovado</option><option value="em_espera">Em espera</option><option value="reprovado">Reprovado</option><option value="ativo_escala">Ativo na escala</option><option value="inativo">Inativo</option>
        </select>
      </Field>
      <Field label="Vínculo / modalidade">
        <select className={inputClass} value={form.vinculo} onChange={(e) => setForm((c) => ({ ...c, vinculo: e.target.value as typeof c.vinculo }))}>
          <option value="a_definir">A definir</option><option value="mei">MEI</option><option value="clt">CLT</option>
        </select>
      </Field>
      <p className="md:col-span-2 rounded-lg bg-primary-100 p-3 text-sm text-primary">
        Este cadastro é interno e não cria login. Foto e vídeo não são obrigatórios porque a entrevista é presencial.
      </p>
    </div>
  );
  if (step === 1) return <DocumentStep entrevistaId={entrevistaId} onUpload={onUpload} uploading={uploading} />;
  if (step === 2) return (
    <div className="grid gap-5 md:grid-cols-2">
      <div><YesNo label="Possui curso de cuidador?" value={r.cursoCuidador} onChange={(value) => setR({ cursoCuidador: value })} />{r.cursoCuidador && <div className="mt-3"><YesNo label="Possui certificado?" value={r.certificadoCuidador} onChange={(value) => setR({ certificadoCuidador: value })} /></div>}</div>
      <div><YesNo label="É técnico de enfermagem?" value={r.tecnicoEnfermagem} onChange={(value) => setR({ tecnicoEnfermagem: value })} />{r.tecnicoEnfermagem && <div className="mt-3"><Field label="Número do COREN"><input className={inputClass} value={r.numeroCoren} onChange={(e) => setR({ numeroCoren: e.target.value })} /></Field></div>}</div>
      <div><YesNo label="Possui graduação?" value={r.graduacao} onChange={(value) => setR({ graduacao: value })} />{r.graduacao && <div className="mt-3"><Field label="Qual graduação?"><input className={inputClass} value={r.graduacaoDescricao} onChange={(e) => setR({ graduacaoDescricao: e.target.value })} /></Field></div>}</div>
      <div><YesNo label="Possui carteira de habilitação?" value={r.habilitacao} onChange={(value) => setR({ habilitacao: value })} />{r.habilitacao && <div className="mt-3"><Field label="Tipo"><input className={inputClass} placeholder="A, B, AB ou outro" value={r.habilitacaoTipo} onChange={(e) => setR({ habilitacaoTipo: e.target.value })} /></Field></div>}</div>
      <div className="md:col-span-2"><YesNo label="Já fez entrevista ou plantão para a Presença?" value={r.experienciaPresenca} onChange={(value) => setR({ experienciaPresenca: value })} />{r.experienciaPresenca && <div className="mt-3"><Field label="Detalhes"><textarea className={areaClass} value={r.experienciaPresencaDescricao} onChange={(e) => setR({ experienciaPresencaDescricao: e.target.value })} /></Field></div>}</div>
    </div>
  );
  if (step === 3) return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="md:col-span-2"><Field label="Nome completo" required><input className={inputClass} value={p.nomeCompleto} onChange={(e) => setP({ nomeCompleto: e.target.value })} /></Field></div>
      <Field label="Categoria"><select className={inputClass} value={p.categoria} onChange={(e) => setP({ categoria: e.target.value as typeof p.categoria })}><option value="cuidador">Cuidador</option><option value="tecnico">Técnico</option><option value="enfermeiro">Enfermeiro</option></select></Field>
      <Field label="Data de nascimento" required><input className={inputClass} type="date" value={p.dataNascimento} onChange={(e) => setP({ dataNascimento: e.target.value })} /><span className="text-xs text-text-muted">{ageFromDate(p.dataNascimento) !== null ? `${ageFromDate(p.dataNascimento)} anos` : ''}</span></Field>
      <Field label="Sexo"><select className={inputClass} value={p.sexo} onChange={(e) => setP({ sexo: e.target.value as typeof p.sexo })}><option value="nao_informado">Não informado</option><option value="feminino">Feminino</option><option value="masculino">Masculino</option></select></Field>
      <Field label="CPF" required><input className={inputClass} inputMode="numeric" maxLength={14} value={p.cpf} onChange={(e) => setP({ cpf: e.target.value })} /></Field>
      <Field label="RG"><input className={inputClass} value={p.rg} onChange={(e) => setP({ rg: e.target.value })} /></Field>
      <Field label="Naturalidade"><input className={inputClass} value={p.naturalidade} onChange={(e) => setP({ naturalidade: e.target.value })} /></Field>
      <Field label="Tempo na cidade"><input className={inputClass} value={p.tempoCidade} onChange={(e) => setP({ tempoCidade: e.target.value })} /></Field>
      <Field label="Nome do pai"><input className={inputClass} value={p.nomePai} onChange={(e) => setP({ nomePai: e.target.value })} /></Field>
      <Field label="Nome da mãe"><input className={inputClass} value={p.nomeMae} onChange={(e) => setP({ nomeMae: e.target.value })} /></Field>
      <Field label="Estado civil"><input className={inputClass} value={p.estadoCivil} onChange={(e) => setP({ estadoCivil: e.target.value })} /></Field>
      <Field label="Religião (opcional)"><input className={inputClass} value={s.religiao} onChange={(e) => setS({ religiao: e.target.value })} /></Field>
    </div>
  );
  if (step === 4) return (
    <div className="grid gap-4 md:grid-cols-3">
      <Field label="Celular / WhatsApp" required><input className={inputClass} inputMode="tel" value={p.celular} onChange={(e) => setP({ celular: e.target.value })} /></Field>
      <label className="mt-7 flex items-center gap-2 text-sm"><input checked={p.celularWhatsapp} type="checkbox" onChange={(e) => setP({ celularWhatsapp: e.target.checked })} />Este número é WhatsApp</label>
      <Field label="Telefone fixo"><input className={inputClass} inputMode="tel" value={p.telefoneFixo} onChange={(e) => setP({ telefoneFixo: e.target.value })} /></Field>
      <Field label="E-mail"><input className={inputClass} type="email" value={p.email} onChange={(e) => setP({ email: e.target.value })} /></Field>
      <Field label="CEP"><input className={inputClass} inputMode="numeric" value={p.cep} onChange={(e) => setP({ cep: e.target.value })} /></Field>
      <Field label="Rua"><input className={inputClass} value={p.logradouro} onChange={(e) => setP({ logradouro: e.target.value })} /></Field>
      <Field label="Número"><input className={inputClass} value={p.numero} onChange={(e) => setP({ numero: e.target.value })} /></Field>
      <Field label="Complemento"><input className={inputClass} value={p.complemento} onChange={(e) => setP({ complemento: e.target.value })} /></Field>
      <Field label="Bairro"><input className={inputClass} value={p.bairro} onChange={(e) => setP({ bairro: e.target.value })} /></Field>
      <Field label="Cidade"><input className={inputClass} value={p.cidade} onChange={(e) => setP({ cidade: e.target.value })} /></Field>
      <Field label="UF"><input className={inputClass} maxLength={2} value={p.uf} onChange={(e) => setP({ uf: e.target.value.toUpperCase() })} /></Field>
      <Field label="Mora com quem?"><input className={inputClass} value={p.moraComQuem} onChange={(e) => setP({ moraComQuem: e.target.value })} /></Field>
    </div>
  );
  if (step === 5) return (
    <div className="grid gap-5 md:grid-cols-2">
      <div><YesNo label="Tem filhos?" value={s.temFilhos} onChange={(value) => setS({ temFilhos: value, idadesFilhos: value ? s.idadesFilhos : [] })} />{s.temFilhos && <div className="mt-3 grid gap-2"><span className="text-sm font-medium">Idades dos filhos</span>{s.idadesFilhos.map((age, index) => <div className="flex gap-2" key={index}><input className={inputClass} min="0" type="number" value={age} onChange={(e) => { const values = [...s.idadesFilhos]; values[index] = Number(e.target.value); setS({ idadesFilhos: values }); }} /><button aria-label="Remover idade" type="button" onClick={() => setS({ idadesFilhos: s.idadesFilhos.filter((_, i) => i !== index) })}><Trash2 className="size-4 text-danger" /></button></div>)}<Button size="sm" type="button" variant="outline" onClick={() => setS({ idadesFilhos: [...s.idadesFilhos, 0] })}><Plus className="size-4" />Adicionar filho</Button></div>}</div>
      <Field label="Se menores, quem cuida enquanto trabalha?"><textarea className={areaClass} value={s.cuidadoFilhosMenores} onChange={(e) => setS({ cuidadoFilhosMenores: e.target.value })} /></Field>
      <Field label="Se maiores, o que fazem?"><textarea className={areaClass} value={s.atividadeFilhosMaiores} onChange={(e) => setS({ atividadeFilhosMaiores: e.target.value })} /></Field>
      <div><YesNo label="Trabalha atualmente?" value={r.trabalhaAtualmente} onChange={(value) => setR({ trabalhaAtualmente: value })} />{r.trabalhaAtualmente && <div className="mt-3"><Field label="Onde?"><input className={inputClass} value={r.localTrabalhoAtual} onChange={(e) => setR({ localTrabalhoAtual: e.target.value })} /></Field></div>}</div>
      <Field label="Carga horária atual"><input className={inputClass} value={r.cargaHorariaAtual} onChange={(e) => setR({ cargaHorariaAtual: e.target.value })} /></Field>
      <Field label="Turno atual"><select className={inputClass} value={r.turnoAtual} onChange={(e) => setR({ turnoAtual: e.target.value as typeof r.turnoAtual })}><option value="">Não informado</option><option value="dia">Dia</option><option value="noite">Noite</option></select></Field>
      <Field label="Escala 12x36"><select className={inputClass} value={r.escalaParidade} onChange={(e) => setR({ escalaParidade: e.target.value as typeof r.escalaParidade })}><option value="">Não informado</option><option value="par">Par</option><option value="impar">Ímpar</option><option value="nao_se_aplica">Não se aplica</option></select></Field>
    </div>
  );
  if (step === 6) return (
    <div className="grid gap-5 md:grid-cols-2">
      <YesNo label="Bebe?" value={s.bebe} onChange={(value) => setS({ bebe: value })} /><YesNo label="Fuma?" value={s.fuma} onChange={(value) => setS({ fuma: value })} />
      <div><YesNo label="Usa medicamento?" value={s.usaMedicamento} onChange={(value) => setS({ usaMedicamento: value })} />{s.usaMedicamento && <div className="mt-3"><Field label="Qual?"><textarea className={areaClass} value={s.medicamentoDescricao} onChange={(e) => setS({ medicamentoDescricao: e.target.value })} /></Field></div>}</div>
      <div><YesNo label="Possui necessidade especial?" value={s.necessidadeEspecial} onChange={(value) => setS({ necessidadeEspecial: value })} />{s.necessidadeEspecial && <div className="mt-3"><Field label="Qual?"><textarea className={areaClass} value={s.necessidadeEspecialDescricao} onChange={(e) => setS({ necessidadeEspecialDescricao: e.target.value })} /></Field></div>}</div>
      <div><YesNo label="Tem problema de saúde?" value={s.problemaSaude} onChange={(value) => setS({ problemaSaude: value })} />{s.problemaSaude && <div className="mt-3"><Field label="Qual?"><textarea className={areaClass} value={s.problemaSaudeDescricao} onChange={(e) => setS({ problemaSaudeDescricao: e.target.value })} /></Field></div>}</div>
      <div><YesNo label="Faz tratamento?" value={s.fazTratamento} onChange={(value) => setS({ fazTratamento: value })} />{s.fazTratamento && <div className="mt-3"><Field label="Qual?"><textarea className={areaClass} value={s.tratamentoDescricao} onChange={(e) => setS({ tratamentoDescricao: e.target.value })} /></Field></div>}</div>
      <Field label="Altura aproximada (cm)"><input className={inputClass} min="50" max="250" type="number" value={s.alturaCm ?? ''} onChange={(e) => setS({ alturaCm: e.target.value ? Number(e.target.value) : null })} /></Field>
      <p className="rounded-lg bg-warning/10 p-3 text-xs text-warning">Dados sensíveis: acesso restrito à administração e supervisão de enfermagem.</p>
    </div>
  );
  if (step === 7) return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field label="Tempo de atuação no cuidado"><input className={inputClass} value={r.tempoAtuacaoCuidado} onChange={(e) => setR({ tempoAtuacaoCuidado: e.target.value })} /></Field>
      <Field label="Profissão anterior"><textarea className={areaClass} value={r.profissaoAnterior} onChange={(e) => setR({ profissaoAnterior: e.target.value })} /></Field>
      <fieldset className="grid gap-2"><legend className="text-sm font-medium">Paciente mais difícil que cuidou</legend>{[['acamado','Acamado'],['desrespeitoso','Desrespeitoso'],['familia_dificil','Família difícil'],['teimoso','Teimoso']].map(([value,label]) => <label className="flex gap-2 text-sm" key={value}><input checked={r.pacienteDificil.includes(value as never)} type="checkbox" onChange={(e) => setR({ pacienteDificil: e.target.checked ? [...r.pacienteDificil, value as never] : r.pacienteDificil.filter((item) => item !== value) })} />{label}</label>)}</fieldset>
      <Field label="Interesse em 12x36"><select className={inputClass} value={r.turnoInteresse} onChange={(e) => setR({ turnoInteresse: e.target.value as typeof r.turnoInteresse })}><option value="nao">Não</option><option value="dia">Dia</option><option value="noite">Noite</option><option value="ambos">Ambos</option></select></Field>
      <Field label="Procedimentos que não sabe realizar"><textarea className={areaClass} value={r.procedimentosNaoSabe} onChange={(e) => setR({ procedimentosNaoSabe: e.target.value })} /></Field><YesNo label="Já deu plantões domiciliares?" value={r.plantoesDomiciliares} onChange={(value) => setR({ plantoesDomiciliares: value })} />
      <div className="md:col-span-2 grid gap-3"><h4 className="font-semibold">Referências profissionais</h4>{form.referencias.map((reference, index) => <div className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-[1fr_1fr_1fr_auto]" key={reference.id ?? index}><input className={inputClass} placeholder="Nome" value={reference.nome} onChange={(e) => setForm((c) => ({ ...c, referencias: c.referencias.map((item,i) => i === index ? { ...item, nome: e.target.value } : item) }))} /><input className={inputClass} placeholder="Telefone" value={reference.telefone} onChange={(e) => setForm((c) => ({ ...c, referencias: c.referencias.map((item,i) => i === index ? { ...item, telefone: e.target.value } : item) }))} /><input className={inputClass} placeholder="Tempo na casa" value={reference.tempoNaCasa} onChange={(e) => setForm((c) => ({ ...c, referencias: c.referencias.map((item,i) => i === index ? { ...item, tempoNaCasa: e.target.value } : item) }))} /><button aria-label="Remover referência" type="button" onClick={() => setForm((c) => ({ ...c, referencias: c.referencias.filter((_,i) => i !== index) }))}><Trash2 className="size-4 text-danger" /></button></div>)}<Button className="justify-self-start" disabled={form.referencias.length >= 10} size="sm" type="button" variant="outline" onClick={() => setForm((c) => ({ ...c, referencias: [...c.referencias, { nome: '', telefone: '', tempoNaCasa: '' }] }))}><Plus className="size-4" />Adicionar referência</Button></div>
    </div>
  );
  if (step === 8) return (
    <div className="grid gap-5 md:grid-cols-2">
      <div><YesNo label="Sabe aferir pressão arterial?" value={r.pressaoAferir} onChange={(value) => setR({ pressaoAferir: value })} /><div className="mt-3 grid gap-3"><YesNo label="Aparelho digital?" value={r.pressaoDigital} onChange={(value) => setR({ pressaoDigital: value })} /><YesNo label="Aparelho analógico?" value={r.pressaoAnalogico} onChange={(value) => setR({ pressaoAnalogico: value })} /><Field label="Valor normal informado"><input className={inputClass} value={r.pressaoValorNormal} onChange={(e) => setR({ pressaoValorNormal: e.target.value })} /></Field></div></div>
      {([['Pulso','pulsoAferir','pulsoValorNormal'],['Frequência respiratória','frequenciaRespiratoriaAferir','frequenciaRespiratoriaValorNormal'],['Temperatura','temperaturaAferir','temperaturaValorNormal'],['Saturação de oxigênio','saturacaoAferir','saturacaoValorNormal']] as const).map(([label,boolKey,valueKey]) => <div key={boolKey}><YesNo label={`Sabe aferir ${label.toLowerCase()}?`} value={r[boolKey]} onChange={(value) => setR({ [boolKey]: value })} /><div className="mt-3"><Field label="Valor normal informado"><input className={inputClass} value={r[valueKey]} onChange={(e) => setR({ [valueKey]: e.target.value })} /></Field></div></div>)}
      <YesNo label="Sabe dar banho na cadeira?" value={r.banhoCadeira} onChange={(value) => setR({ banhoCadeira: value })} /><YesNo label="Sabe transferir o paciente?" value={r.transferenciaPaciente} onChange={(value) => setR({ transferenciaPaciente: value })} />
      <Field label="Quando comunicar a supervisão?"><textarea className={areaClass} value={r.comunicarSupervisao} onChange={(e) => setR({ comunicarSupervisao: e.target.value })} /></Field><Field label="Quando chamar o SAMU?"><textarea className={areaClass} value={r.chamarSamu} onChange={(e) => setR({ chamarSamu: e.target.value })} /></Field>
    </div>
  );
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2"><Field label="Observações gerais"><textarea className={`${areaClass} min-h-36`} value={form.observacoesGerais} onChange={(e) => setForm((c) => ({ ...c, observacoesGerais: e.target.value }))} /></Field></div>
      <Field label="Parecer final" required><select className={inputClass} value={form.parecerFinal ?? ''} onChange={(e) => { const value = (e.target.value || null) as typeof form.parecerFinal; setForm((c) => ({ ...c, parecerFinal: value, statusCadastro: value ?? c.statusCadastro })); }}><option value="">Selecione</option><option value="aprovado">Aprovado</option><option value="em_espera">Em espera</option><option value="reprovado">Reprovado</option></select></Field>
      <Field label="Disponibilidade informada"><textarea className={areaClass} value={form.disponibilidadeInformada} onChange={(e) => setForm((c) => ({ ...c, disponibilidadeInformada: e.target.value }))} /></Field>
      <label className="md:col-span-2 flex items-start gap-3 rounded-lg border border-border p-4 text-sm"><input checked={form.consentimento} className="mt-1" type="checkbox" onChange={(e) => setForm((c) => ({ ...c, consentimento: e.target.checked, consentimentoEm: e.target.checked ? new Date().toISOString() : null }))} /><span><strong>Consentimento do candidato</strong><br /><span className="text-text-muted">Confirmo que o candidato autorizou o tratamento dos dados fornecidos nesta entrevista.</span></span></label>
    </div>
  );
}

export function EntrevistaAdmissaoPage() {
  const params = useParams<{ entrevistaId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const usuario = useAuthStore((state) => state.usuario);
  const [step, setStep] = useState(0);
  const [entrevistaId, setEntrevistaId] = useState<string | null>(params.entrevistaId ?? null);
  const [form, setForm] = useState<SalvarEntrevistaAdmissaoBody | null>(null);
  const [message, setMessage] = useState('');
  const lastSaved = useRef('');

  const interviewers = useQuery({ queryKey: ['admissoes', 'entrevistadores'], queryFn: listarEntrevistadoresAdmissao });
  const interview = useQuery({ queryKey: ['admissoes', 'entrevista', params.entrevistaId], queryFn: () => obterEntrevistaAdmissao(params.entrevistaId!), enabled: Boolean(params.entrevistaId) });

  useEffect(() => {
    if (interview.data) {
      const payload = SalvarEntrevistaAdmissaoBodySchema.parse({
        entrevistadorId: interview.data.entrevistadorId,
        dataEntrevista: interview.data.dataEntrevista,
        statusCadastro: interview.data.statusCadastro,
        vinculo: interview.data.vinculo,
        etapaAtual: interview.data.etapaAtual,
        versao: interview.data.versao,
        profissional: interview.data.profissional,
        respostas: interview.data.respostas,
        sensiveis: interview.data.sensiveis,
        referencias: interview.data.referencias,
        observacoesGerais: interview.data.observacoesGerais,
        parecerFinal: interview.data.parecerFinal,
        disponibilidadeInformada: interview.data.disponibilidadeInformada,
        consentimento: interview.data.consentimento,
        consentimentoEm: interview.data.consentimentoEm,
      });
      setForm(payload);
      setStep(payload.etapaAtual);
      lastSaved.current = JSON.stringify({ ...payload, versao: 0 });
    }
  }, [interview.data]);

  useEffect(() => {
    if (!params.entrevistaId && interviewers.data?.length && !form) {
      const interviewer = interviewers.data.find((item) => item.id === usuario?.id) ?? interviewers.data[0]!;
      setForm(emptyForm(interviewer.id));
    }
  }, [form, interviewers.data, params.entrevistaId, usuario?.id]);

  const save = useMutation({
    mutationFn: async ({ final, payload }: { final: boolean; payload: SalvarEntrevistaAdmissaoBody }) => {
      if (!entrevistaId) return criarEntrevistaAdmissao(payload);
      return final ? finalizarEntrevistaAdmissao(entrevistaId, payload) : salvarEntrevistaAdmissao(entrevistaId, payload);
    },
    onSuccess: (result, variables) => {
      const wasExisting = Boolean(entrevistaId);
      setEntrevistaId(result.id);
      lastSaved.current = JSON.stringify({ ...variables.payload, versao: 0 });
      if (wasExisting) setForm((current) => current ? { ...current, versao: current.versao + 1 } : current);
      setMessage(variables.final ? 'Entrevista finalizada.' : 'Rascunho salvo.');
      void queryClient.invalidateQueries({ queryKey: ['admissoes'] });
      if (variables.final) navigate(`/empresa/entrevistas/${result.id}`);
      else if (!wasExisting) navigate(`/empresa/entrevistas/${result.id}/editar`, { replace: true });
    },
    onError: (error) => setMessage(getApiErrorMessage(error, 'Não foi possível salvar a entrevista.')),
  });
  const upload = useMutation({
    mutationFn: ({ tipo, file }: { tipo: TipoAnexoEntrevista; file: File }) => enviarAnexoEntrevista(entrevistaId!, tipo, file),
    onSuccess: () => setMessage('Anexo enviado com sucesso.'),
    onError: (error) => setMessage(getApiErrorMessage(error, 'Não foi possível enviar o anexo.')),
  });

  const comparable = useMemo(() => form ? JSON.stringify({ ...form, versao: 0 }) : '', [form]);
  useEffect(() => {
    if (!form || !entrevistaId || save.isPending || comparable === lastSaved.current) return;
    const timer = window.setTimeout(() => save.mutate({ final: false, payload: form }), 1200);
    return () => window.clearTimeout(timer);
  }, [comparable, entrevistaId, form, save]);

  if (interviewers.isLoading || (params.entrevistaId && interview.isLoading) || !form) return <p className="p-6">Carregando entrevista…</p>;
  if (interviewers.isError || interview.isError) return <p className="p-6 text-danger">Não foi possível abrir a entrevista.</p>;

  function saveCurrent(final = false) {
    const payload = { ...form!, etapaAtual: step };
    const parsed = (final ? FinalizarEntrevistaAdmissaoBodySchema : SalvarEntrevistaAdmissaoBodySchema).safeParse(payload);
    if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? 'Revise os campos.'); return; }
    save.mutate({ final, payload: parsed.data });
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><Link className="inline-flex items-center gap-1 text-sm text-primary" to="/empresa/profissionais"><ArrowLeft className="size-4" />Profissionais da empresa</Link><h2 className="mt-2 text-2xl font-semibold text-primary">Entrevista de admissão</h2><p className="text-sm text-text-muted">Etapa {step + 1} de {steps.length} · {steps[step]}</p></div>
        <div className="flex gap-2"><Button disabled={save.isPending} type="button" variant="outline" onClick={() => saveCurrent(false)}><Save className="size-4" />Salvar rascunho</Button>{entrevistaId && <Button asChild variant="outline"><Link to={`/empresa/entrevistas/${entrevistaId}`}>Ver ficha</Link></Button>}</div>
      </header>
      <div aria-label="Progresso da entrevista" className="grid grid-cols-5 gap-1 md:grid-cols-10">{steps.map((label, index) => <button aria-label={`Etapa ${index + 1}: ${label}`} className={`h-2 rounded-full ${index <= step ? 'bg-primary' : 'bg-border'}`} key={label} title={label} type="button" onClick={() => { setStep(index); setForm((c) => c ? { ...c, etapaAtual: index } : c); }} />)}</div>
      <section className="rounded-xl border border-border bg-bg-elevated p-4 md:p-6"><h3 className="mb-5 text-lg font-semibold">{steps[step]}</h3><StepContent entrevistaId={entrevistaId} form={form} interviewers={interviewers.data ?? []} setForm={(update) => setForm((current) => current ? update(current) : current)} step={step} uploading={upload.isPending} onUpload={(tipo, file) => upload.mutate({ tipo, file })} /></section>
      {message && <p aria-live="polite" className={`rounded-lg p-3 text-sm ${message.includes('salv') || message.includes('sucesso') || message.includes('finalizada') ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>{message}</p>}
      <footer className="flex items-center justify-between gap-3"><Button disabled={step === 0} type="button" variant="outline" onClick={() => { const next = Math.max(0, step - 1); setStep(next); setForm((c) => c ? { ...c, etapaAtual: next } : c); }}><ArrowLeft className="size-4" />Anterior</Button>{step < steps.length - 1 ? <Button type="button" onClick={() => { saveCurrent(false); const next = step + 1; setStep(next); setForm((c) => c ? { ...c, etapaAtual: next } : c); }}><span>Próxima</span><ArrowRight className="size-4" /></Button> : <Button disabled={save.isPending} type="button" onClick={() => saveCurrent(true)}><Check className="size-4" />Finalizar entrevista</Button>}</footer>
    </div>
  );
}
