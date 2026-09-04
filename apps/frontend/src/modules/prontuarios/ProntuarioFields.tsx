/* eslint-disable max-lines */
import { Plus, Trash2 } from 'lucide-react';

import type {
  DadosPediatricos,
  DadosTipo1,
  DadosTipo2,
  DadosTipo3,
  MedicacaoProntuario,
  SinaisVitais,
} from '@quero-cuidar/shared';
import { Button } from '@/components/ui/button';

const fieldClass = 'min-h-11 rounded-md border border-border bg-bg px-3 py-2 disabled:opacity-70';
const areaClass = `${fieldClass} min-h-24`;

function splitList(value: string) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function TextArea(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  placeholder?: string;
}) {
  return (
    <label className="grid gap-2">
      {props.label}
      <textarea
        className={areaClass}
        disabled={props.disabled}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </label>
  );
}

function TextInput(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  placeholder?: string;
}) {
  return (
    <label className="grid gap-2">
      {props.label}
      <input
        className={fieldClass}
        disabled={props.disabled}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </label>
  );
}

function ListInput(props: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
  placeholder?: string;
}) {
  return (
    <TextInput
      disabled={props.disabled}
      label={props.label}
      placeholder={props.placeholder ?? 'Separe os itens por virgula'}
      value={props.value.join(', ')}
      onChange={(value) => props.onChange(splitList(value))}
    />
  );
}

export function Tipo1Fields(props: {
  value: DadosTipo1;
  onChange: (value: DadosTipo1) => void;
  disabled: boolean;
}) {
  const update = <K extends keyof DadosTipo1>(key: K, value: DadosTipo1[K]) =>
    props.onChange({ ...props.value, [key]: value });
  return (
    <fieldset className="grid gap-4 rounded-lg border border-border p-4" disabled={props.disabled}>
      <legend className="px-2 font-semibold">Companhia e seguranca</legend>
      <TextArea
        disabled={props.disabled}
        label="Estado geral"
        value={props.value.estadoGeral}
        onChange={(v) => update('estadoGeral', v)}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          disabled={props.disabled}
          label="Nivel de consciencia"
          value={props.value.nivelConsciencia}
          onChange={(v) => update('nivelConsciencia', v)}
        />
        <TextInput
          disabled={props.disabled}
          label="Humor"
          value={props.value.humor}
          onChange={(v) => update('humor', v)}
        />
        <ListInput
          disabled={props.disabled}
          label="Seguranca do ambiente"
          value={props.value.segurancaAmbiente}
          onChange={(v) => update('segurancaAmbiente', v)}
        />
        <TextInput
          disabled={props.disabled}
          label="Risco de queda"
          value={props.value.riscoQueda}
          onChange={(v) => update('riscoQueda', v)}
        />
      </div>
      <ListInput
        disabled={props.disabled}
        label="Atividades de vida diaria (AVDs)"
        value={props.value.avds}
        onChange={(v) => update('avds', v)}
      />
      <TextArea
        disabled={props.disabled}
        label="Atividades realizadas"
        value={props.value.atividadesRealizadas}
        onChange={(v) => update('atividadesRealizadas', v)}
      />
      <label className="flex items-center gap-3">
        <input
          checked={props.value.confirmacaoTecnica}
          disabled={props.disabled}
          type="checkbox"
          onChange={(e) => update('confirmacaoTecnica', e.target.checked)}
        />
        Confirmo que as observacoes tecnicas acima refletem o plantao.
      </label>
    </fieldset>
  );
}

function MedicationTable(props: {
  value: MedicacaoProntuario[];
  onChange: (value: MedicacaoProntuario[]) => void;
  disabled: boolean;
}) {
  const update = (index: number, key: keyof MedicacaoProntuario, value: string) =>
    props.onChange(
      props.value.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    );
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-medium">Medicacoes administradas</h4>
        {!props.disabled ? (
          <Button
            size="sm"
            type="button"
            variant="outline"
            onClick={() =>
              props.onChange([...props.value, { medicamento: '', dose: '', horario: '', via: '' }])
            }
          >
            <Plus className="size-4" />
            Adicionar
          </Button>
        ) : null}
      </div>
      {props.value.length === 0 ? (
        <p className="text-sm text-text-muted">Nenhuma medicacao registrada.</p>
      ) : null}
      {props.value.map((item, index) => (
        <div
          className="grid gap-2 rounded-md bg-surface p-3 md:grid-cols-5"
          key={`${index}-${item.medicamento}`}
        >
          {(['medicamento', 'dose', 'horario', 'via'] as const).map((key) => (
            <input
              aria-label={key}
              className={fieldClass}
              disabled={props.disabled}
              key={key}
              placeholder={key}
              value={item[key]}
              onChange={(e) => update(index, key, e.target.value)}
            />
          ))}
          {!props.disabled ? (
            <Button
              aria-label="Remover medicacao"
              type="button"
              variant="ghost"
              onClick={() =>
                props.onChange(props.value.filter((_, itemIndex) => itemIndex !== index))
              }
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function Tipo2Fields(props: {
  value: DadosTipo2;
  onChange: (value: DadosTipo2) => void;
  disabled: boolean;
}) {
  const update = <K extends keyof DadosTipo2>(key: K, value: DadosTipo2[K]) =>
    props.onChange({ ...props.value, [key]: value });
  return (
    <fieldset className="grid gap-4 rounded-lg border border-border p-4" disabled={props.disabled}>
      <legend className="px-2 font-semibold">Atividades de vida diaria</legend>
      <TextArea
        disabled={props.disabled}
        label="Estado geral inicial"
        value={props.value.estadoGeralInicial}
        onChange={(v) => update('estadoGeralInicial', v)}
      />
      <TextInput
        disabled={props.disabled}
        label="Mobilidade"
        value={props.value.mobilidade}
        onChange={(v) => update('mobilidade', v)}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <ListInput
          disabled={props.disabled}
          label="Higiene"
          value={props.value.higiene}
          onChange={(v) => update('higiene', v)}
        />
        <ListInput
          disabled={props.disabled}
          label="Conforto"
          value={props.value.conforto}
          onChange={(v) => update('conforto', v)}
        />
        <ListInput
          disabled={props.disabled}
          label="Alimentacao e hidratacao"
          value={props.value.alimentacaoHidratacao}
          onChange={(v) => update('alimentacaoHidratacao', v)}
        />
        <ListInput
          disabled={props.disabled}
          label="Eliminacoes"
          value={props.value.eliminacoes}
          onChange={(v) => update('eliminacoes', v)}
        />
      </div>
      <TextArea
        disabled={props.disabled}
        label="Integridade da pele"
        value={props.value.integridadePele}
        onChange={(v) => update('integridadePele', v)}
      />
      <MedicationTable
        disabled={props.disabled}
        value={props.value.medicacoes}
        onChange={(v) => update('medicacoes', v)}
      />
      <VitalFields
        disabled={props.disabled}
        value={props.value.sinaisVitais}
        onChange={(v) => update('sinaisVitais', v)}
      />
      <TextArea
        disabled={props.disabled}
        label="Sono"
        value={props.value.sono}
        onChange={(v) => update('sono', v)}
      />
      <TextArea
        disabled={props.disabled}
        label="Orientacoes para o proximo plantao"
        value={props.value.orientacoesProximoPlantao}
        onChange={(v) => update('orientacoesProximoPlantao', v)}
      />
    </fieldset>
  );
}

function VitalFields(props: {
  value: SinaisVitais;
  onChange: (value: SinaisVitais) => void;
  disabled: boolean;
  required?: boolean;
}) {
  const labels: Record<keyof SinaisVitais, string> = {
    paSistolica: 'PA sistolica',
    paDiastolica: 'PA diastolica',
    fc: 'FC',
    fr: 'FR',
    temperatura: 'Temperatura',
    saturacaoO2: 'Saturacao O2',
    glicemia: 'Glicemia',
  };
  return (
    <div className="grid gap-3">
      <h4 className="font-medium">Sinais vitais {props.required ? '(obrigatorios)' : ''}</h4>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(Object.keys(labels) as (keyof SinaisVitais)[]).map((key) => (
          <label className="grid gap-1 text-sm" key={key}>
            {labels[key]}
            <input
              className={fieldClass}
              disabled={props.disabled}
              inputMode="decimal"
              type="number"
              value={props.value[key] ?? ''}
              onChange={(e) =>
                props.onChange({
                  ...props.value,
                  [key]: e.target.value === '' ? null : Number(e.target.value),
                })
              }
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function Tipo3Fields(props: {
  value: DadosTipo3;
  onChange: (value: DadosTipo3) => void;
  disabled: boolean;
}) {
  const update = <K extends keyof DadosTipo3>(key: K, value: DadosTipo3[K]) =>
    props.onChange({ ...props.value, [key]: value });
  return (
    <fieldset className="grid gap-4 rounded-lg border border-border p-4" disabled={props.disabled}>
      <legend className="px-2 font-semibold">Cuidado intensivo</legend>
      <TextArea
        disabled={props.disabled}
        label="Estado clinico"
        value={props.value.estadoClinico}
        onChange={(v) => update('estadoClinico', v)}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <ListInput
          disabled={props.disabled}
          label="Suporte vital"
          value={props.value.suporteVital}
          onChange={(v) => update('suporteVital', v)}
        />
        <ListInput
          disabled={props.disabled}
          label="Dispositivos"
          value={props.value.dispositivos}
          onChange={(v) => update('dispositivos', v)}
        />
        <ListInput
          disabled={props.disabled}
          label="Procedimentos"
          value={props.value.procedimentos}
          onChange={(v) => update('procedimentos', v)}
        />
        <ListInput
          disabled={props.disabled}
          label="Eliminacoes"
          value={props.value.eliminacoes}
          onChange={(v) => update('eliminacoes', v)}
        />
      </div>
      <VitalFields
        required
        disabled={props.disabled}
        value={props.value.sinaisVitais}
        onChange={(v) => update('sinaisVitais', v)}
      />
      <TextArea
        disabled={props.disabled}
        label="Nutricao"
        value={props.value.nutricao}
        onChange={(v) => update('nutricao', v)}
      />
      <TextArea
        disabled={props.disabled}
        label="Integridade da pele"
        value={props.value.integridadePele}
        onChange={(v) => update('integridadePele', v)}
      />
      <TextArea
        disabled={props.disabled}
        label="Intercorrencias criticas"
        value={props.value.intercorrenciasCriticas}
        onChange={(v) => update('intercorrenciasCriticas', v)}
      />
      <TextArea
        disabled={props.disabled}
        label="Conduta clinica"
        value={props.value.condutaClinica}
        onChange={(v) => update('condutaClinica', v)}
      />
      <TextArea
        disabled={props.disabled}
        label="Comunicacao com medico"
        value={props.value.comunicacaoMedico}
        onChange={(v) => update('comunicacaoMedico', v)}
      />
    </fieldset>
  );
}

export function PediatricFields(props: {
  value: DadosPediatricos;
  onChange: (value: DadosPediatricos) => void;
  disabled: boolean;
}) {
  return (
    <fieldset
      className="grid gap-4 rounded-lg border border-primary/40 bg-primary/5 p-4"
      disabled={props.disabled}
    >
      <legend className="px-2 font-semibold text-primary">Variacao pediatrica</legend>
      <TextArea
        disabled={props.disabled}
        label="Orientacoes ao responsavel"
        value={props.value.orientacoesResponsavel}
        onChange={(v) => props.onChange({ ...props.value, orientacoesResponsavel: v })}
      />
      <div className="flex flex-wrap gap-5">
        {(
          [
            ['febre', 'Febre'],
            ['desidratacao', 'Desidratacao'],
            ['sinaisGravidade', 'Sinais de gravidade'],
          ] as const
        ).map(([key, label]) => (
          <label className="flex items-center gap-2" key={key}>
            <input
              checked={props.value.alertasPediatricos[key]}
              disabled={props.disabled}
              type="checkbox"
              onChange={(e) =>
                props.onChange({
                  ...props.value,
                  alertasPediatricos: {
                    ...props.value.alertasPediatricos,
                    [key]: e.target.checked,
                  },
                })
              }
            />
            {label}
          </label>
        ))}
      </div>
      <ListInput
        disabled={props.disabled}
        label="Materiais educativos fornecidos"
        value={props.value.materiaisEducativos}
        onChange={(v) => props.onChange({ ...props.value, materiaisEducativos: v })}
      />
    </fieldset>
  );
}
