import type { MetodoPagamento } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { buscarPlantao } from '@/modules/plantoes/plantao-api';
import { formatMoney } from '@/modules/plantoes/plantao-format';
import { useAuthStore } from '@/stores/auth-store';
import { buscarPagamentoPorPlantao, criarCobranca, solicitarEstorno } from './pagamento-api';
import { PaymentMethodSelector } from './PaymentMethodSelector';
import { PaymentStatusCard } from './PaymentStatusCard';
import { formatTaxaPercentual, seloTaxaLabel } from './taxa-format';

function qrCodeSource(value: string) {
  return value.startsWith('data:') ? value : `data:image/png;base64,${value}`;
}

// eslint-disable-next-line complexity
export function PaymentPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [metodo, setMetodo] = useState<MetodoPagamento>('PIX');
  const [copiado, setCopiado] = useState(false);
  const plantaoQuery = useQuery({
    queryKey: ['plantoes', id],
    queryFn: () => buscarPlantao(id!),
    enabled: Boolean(id),
  });
  const pagamentoQuery = useQuery({
    queryKey: ['pagamentos', 'plantao', id],
    queryFn: () => buscarPagamentoPorPlantao(id!),
    enabled: Boolean(id),
  });
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['pagamentos', 'plantao', id] });
  };
  const cobrarMutation = useMutation({
    mutationFn: () => criarCobranca(id!, metodo),
    onSuccess: invalidate,
  });
  const estornarMutation = useMutation({
    mutationFn: (pagamentoId: string) => solicitarEstorno(pagamentoId),
    onSuccess: invalidate,
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (!id) return <Navigate replace to="/plantoes" />;

  const plantao = plantaoQuery.data;
  const pagamento = pagamentoQuery.data;
  const error =
    plantaoQuery.error || pagamentoQuery.error || cobrarMutation.error || estornarMutation.error;

  async function copyPix() {
    if (!pagamento?.pixCopiaCola) return;
    await navigator.clipboard.writeText(pagamento.pixCopiaCola);
    setCopiado(true);
  }

  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Pagamento protegido</p>
        <h2 className="mt-2 text-3xl font-semibold leading-tight">Pagamento do plantao</h2>
        <p className="mt-2 max-w-3xl text-text-muted">
          A cobranca e processada pelo Asaas. O profissional so recebe depois do cuidado concluido,
          prontuario finalizado e prazo de contestacao.
        </p>
      </header>

      {(plantaoQuery.isLoading || pagamentoQuery.isLoading) && (
        <p className="text-text-muted">Carregando pagamento...</p>
      )}

      {plantao && (
        <section className="grid gap-3 border-y border-border py-5 sm:grid-cols-3">
          <div>
            <p className="text-sm text-text-muted">Pessoa assistida</p>
            <p className="mt-1 font-medium">{plantao.pacienteNome ?? 'Plantao'}</p>
          </div>
          <div>
            <p className="text-sm text-text-muted">Valor</p>
            <p className="mt-1 font-medium">{formatMoney(plantao.valorBruto)}</p>
          </div>
          <div>
            <p className="text-sm text-text-muted">Intermediacao</p>
            <p className="mt-1 font-medium">{formatMoney(plantao.taxaPlataforma)}</p>
            <p className="text-sm text-text-muted">
              {formatTaxaPercentual(plantao.taxaPercentual)} · {seloTaxaLabel[plantao.taxaSelo]}
            </p>
          </div>
        </section>
      )}

      {!pagamento && plantao && usuario.tipo === 'familia' && (
        <section className="grid gap-5">
          <PaymentMethodSelector value={metodo} onChange={setMetodo} />
          <div className="flex items-start gap-3 rounded-md border border-info/30 bg-info/10 p-4">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-5 text-info" />
            <p className="text-sm leading-6">
              O Quero Cuidar nao recebe nem armazena dados do seu cartao. Para cartao e boleto, a
              conclusao acontece na pagina segura do Asaas.
            </p>
          </div>
          <Button
            className="w-full sm:w-fit"
            disabled={cobrarMutation.isPending || plantao.status !== 'agendado'}
            onClick={() => cobrarMutation.mutate()}
          >
            {cobrarMutation.isPending ? 'Gerando cobranca...' : 'Gerar cobranca segura'}
          </Button>
          {plantao.status !== 'agendado' && (
            <p className="text-sm text-text-muted">
              O pagamento sera liberado assim que a familia confirmar o profissional.
            </p>
          )}
        </section>
      )}

      {pagamento && (
        <>
          <PaymentStatusCard pagamento={pagamento} />
          {pagamento.metodo === 'PIX' && pagamento.pixQrCode && (
            <section className="grid justify-items-start gap-4 border-y border-border py-5">
              <h3 className="font-semibold">Pague com Pix</h3>
              <img
                alt="QR Code Pix da cobranca"
                className="size-64 max-w-full rounded-md border border-border bg-white p-3"
                src={qrCodeSource(pagamento.pixQrCode)}
              />
              {pagamento.pixCopiaCola && (
                <>
                  <label className="grid w-full max-w-3xl gap-2">
                    <span className="text-sm font-medium">Pix copia e cola</span>
                    <textarea
                      className="min-h-24 rounded-md border border-border bg-bg p-3 text-sm"
                      readOnly
                      value={pagamento.pixCopiaCola}
                    />
                  </label>
                  <Button variant="outline" onClick={() => void copyPix()}>
                    <Copy aria-hidden="true" className="size-4" />
                    {copiado ? 'Codigo copiado' : 'Copiar codigo Pix'}
                  </Button>
                </>
              )}
            </section>
          )}
          {(pagamento.invoiceUrl || pagamento.boletoUrl) && pagamento.status === 'PENDING' && (
            <Button asChild className="w-full sm:w-fit">
              <a
                href={pagamento.boletoUrl ?? pagamento.invoiceUrl ?? '#'}
                rel="noreferrer"
                target="_blank"
              >
                <ExternalLink aria-hidden="true" className="size-4" />
                Abrir pagina segura do Asaas
              </a>
            </Button>
          )}
          {usuario.tipo === 'familia' && plantao?.status === 'cancelado' && (
            <Button
              disabled={
                estornarMutation.isPending ||
                pagamento.status === 'REFUNDED' ||
                pagamento.status === 'CANCELLED'
              }
              variant="outline"
              onClick={() => estornarMutation.mutate(pagamento.id)}
            >
              Solicitar estorno
            </Button>
          )}
        </>
      )}

      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(error, 'Nao foi possivel carregar ou gerar o pagamento.')}
        </p>
      )}

      <Button asChild className="w-full sm:w-fit" variant="ghost">
        <Link to={`/plantoes/${id}`}>Voltar ao plantao</Link>
      </Button>
    </div>
  );
}
