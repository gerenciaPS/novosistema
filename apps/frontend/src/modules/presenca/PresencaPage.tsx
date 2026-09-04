import { ERROR_CODES, type TipoPresenca } from '@quero-cuidar/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorCode, getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { CapturaFotoAoVivo } from './CapturaFotoAoVivo';
import {
  obterLocalizacaoAtual,
  registrarPresenca,
  solicitarPresencaExcepcional,
  type LocalizacaoCapturada,
} from './presenca-api';

// Camera, GPS, janela, excecao e assinatura convergem nesta unica tela operacional.
// eslint-disable-next-line complexity
export function PresencaPage({
  tipo,
  excepcional = false,
}: {
  tipo: TipoPresenca;
  excepcional?: boolean;
}) {
  const { id } = useParams();
  const usuario = useAuthStore((state) => state.usuario);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [foto, setFoto] = useState<Blob>();
  const [localizacao, setLocalizacao] = useState<LocalizacaoCapturada>();
  const [motivo, setMotivo] = useState('');
  const [assinaturaPin, setAssinaturaPin] = useState('');
  const [erroLocalizacao, setErroLocalizacao] = useState<string>();
  const [usarExcecao, setUsarExcecao] = useState(excepcional);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!id || !foto) throw new Error('Capture a foto ao vivo antes de continuar.');
      const posicao = localizacao ?? (await obterLocalizacaoAtual());
      setLocalizacao(posicao);
      const base = { plantaoId: id, tipo, foto, localizacao: posicao, assinaturaPin };
      return usarExcecao
        ? solicitarPresencaExcepcional({ ...base, motivo })
        : registrarPresenca(base);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['plantoes'] });
      navigate(`/plantoes/${id}`, { replace: true });
    },
    onError: (error) => {
      if (getApiErrorCode(error) === ERROR_CODES.PRESENCA_FORA_DA_JANELA) setUsarExcecao(true);
    },
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (!id) return <Navigate replace to="/plantoes" />;
  if (!['cuidador', 'tecnico', 'enfermeiro'].includes(usuario.tipo))
    return <Navigate replace to={`/plantoes/${id}`} />;

  const rotulo = tipo === 'checkin' ? 'check-in' : 'check-out';
  const erro = mutation.error
    ? getApiErrorMessage(mutation.error, `Nao foi possivel registrar o ${rotulo}.`)
    : undefined;

  async function capturarLocalizacao() {
    setErroLocalizacao(undefined);
    try {
      setLocalizacao(await obterLocalizacaoAtual());
    } catch (error) {
      setErroLocalizacao(
        error instanceof Error ? error.message : 'Nao foi possivel obter a localizacao.',
      );
    }
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="grid gap-2 border-b border-border pb-5">
        <Link className="text-sm font-medium text-primary hover:underline" to={`/plantoes/${id}`}>
          Voltar ao plantao
        </Link>
        <p className="text-sm font-medium uppercase text-primary">Presenca segura</p>
        <h2 className="text-3xl font-semibold">
          {usarExcecao ? `Solicitar ${rotulo} excepcional` : `Fazer ${rotulo}`}
        </h2>
        <p className="text-text-muted">
          A foto e a localizacao sao coletadas apenas para validar este registro.
        </p>
      </header>

      <CapturaFotoAoVivo onChange={setFoto} />

      <section className="grid gap-3 border-y border-border py-5">
        <h3 className="font-semibold">Localizacao</h3>
        <p className="text-sm text-text-muted">
          O registro precisa estar em um raio de ate 100 metros do endereco do paciente.
        </p>
        {localizacao ? (
          <p className="flex items-center gap-2 text-sm text-success">
            <CheckCircle2 aria-hidden="true" className="size-5" />
            Localizacao capturada com precisao de aproximadamente{' '}
            {Math.round(localizacao.precisaoMetros ?? 0)} m.
          </p>
        ) : (
          <Button type="button" variant="outline" onClick={() => void capturarLocalizacao()}>
            <MapPin aria-hidden="true" className="size-4" />
            Obter localizacao
          </Button>
        )}
        {erroLocalizacao ? (
          <p className="text-sm text-danger" role="alert">
            {erroLocalizacao}
          </p>
        ) : null}
      </section>

      {usarExcecao ? (
        <section className="grid gap-2">
          <label className="font-medium" htmlFor="motivo-excecao">
            Motivo da excecao
          </label>
          <textarea
            id="motivo-excecao"
            className="min-h-28 rounded-md border border-border bg-bg p-3"
            maxLength={1000}
            required
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
          />
          <p className="text-sm text-text-muted">
            A familia precisa aprovar antes que o plantao mude de estado.
          </p>
        </section>
      ) : null}

      {tipo === 'checkout' ? (
        <section className="grid gap-2">
          <label className="font-medium" htmlFor="assinatura-pin">
            PIN de assinatura
          </label>
          <input
            id="assinatura-pin"
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            inputMode="numeric"
            maxLength={8}
            pattern="[0-9]{4,8}"
            placeholder="4 a 8 digitos"
            type="password"
            value={assinaturaPin}
            onChange={(event) => setAssinaturaPin(event.target.value.replace(/\D/g, ''))}
          />
        </section>
      ) : null}

      {erro ? (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {erro}
        </p>
      ) : null}

      <div className="sticky bottom-0 border-t border-border bg-bg py-4">
        <Button
          className="w-full sm:w-auto"
          disabled={
            mutation.isPending ||
            !foto ||
            !localizacao ||
            (usarExcecao && motivo.trim().length < 10) ||
            (tipo === 'checkout' && !/^\d{4,8}$/.test(assinaturaPin))
          }
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending
            ? 'Enviando...'
            : usarExcecao
              ? 'Enviar para aprovacao da familia'
              : `Confirmar ${rotulo}`}
        </Button>
      </div>
    </div>
  );
}
