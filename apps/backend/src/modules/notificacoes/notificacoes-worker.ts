import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { supabaseAdmin } from '../../config/supabase';

interface NotificacaoWorkerRow {
  id: string;
  usuario_id: string;
  plantao_id: string | null;
  tipo: string;
  titulo: string;
  mensagem: string;
}
interface PlantaoWorkerRow {
  id: string;
  familia_id: string;
  profissional_id: string | null;
  status: string;
  inicio: string;
}

export class NotificacoesWorker {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

  start() {
    if (this.timer) return;
    void this.processar();
    this.timer = setInterval(() => void this.processar(), 5 * 60_000);
    this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async processar() {
    if (this.running) return;
    this.running = true;
    try {
      await this.processarPrazosPresenca();
      await this.processarExpiracoesTransferencias();
      await this.reforcarConvites();
      await this.notificarInicioIminente();
      await this.notificarEstoqueCritico();
      await this.registrarWhatsAppContatos();
      await this.registrarUrgencias();
      await this.gerarResumosDiarios();
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'erro desconhecido' },
        'Falha no worker de notificacoes avancadas',
      );
    } finally {
      this.running = false;
    }
  }

  private async processarPrazosPresenca() {
    const { error } = await supabaseAdmin.rpc('processar_prazos_solicitacoes_presenca', {
      p_agora: new Date().toISOString(),
    });
    if (error) throw error;
  }

  private async processarExpiracoesTransferencias() {
    const { error } = await supabaseAdmin.rpc('processar_expiracoes_transferencias_paciente', {
      p_agora: new Date().toISOString(),
    });
    if (error) throw error;
  }

  private async reforcarConvites() {
    const limite = new Date(Date.now() - 5 * 60 * 60_000).toISOString();
    const { data, error } = await supabaseAdmin
      .from('notificacoes')
      .select('id,usuario_id,plantao_id,tipo,titulo,mensagem')
      .eq('tipo', 'convite_enviado')
      .is('lida_em', null)
      .lte('criado_em', limite)
      .returns<NotificacaoWorkerRow[]>();
    if (error) throw error;
    for (const item of data ?? []) {
      if (!item.plantao_id) continue;
      const { data: plantao } = await supabaseAdmin
        .from('plantoes')
        .select('status,inicio')
        .eq('id', item.plantao_id)
        .maybeSingle<{ status: string; inicio: string }>();
      if (
        !plantao ||
        new Date(plantao.inicio) <= new Date() ||
        !['convite_enviado', 'interesse_manifestado', 'em_negociacao'].includes(plantao.status)
      )
        continue;
      await this.inserirNotificacao({
        usuario_id: item.usuario_id,
        plantao_id: item.plantao_id,
        tipo: 'convite_enviado',
        titulo: `Lembrete: ${item.titulo}`,
        mensagem: item.mensagem,
        reforco_de: item.id,
        origem_chave: `convite-reforco:${item.id}`,
      });
    }
  }

  private async notificarInicioIminente() {
    const agora = new Date();
    const emUmaHora = new Date(agora.getTime() + 60 * 60_000);
    const { data, error } = await supabaseAdmin
      .from('plantoes')
      .select('id,familia_id,profissional_id,status,inicio')
      .eq('status', 'agendado')
      .gte('inicio', agora.toISOString())
      .lte('inicio', emUmaHora.toISOString())
      .returns<PlantaoWorkerRow[]>();
    if (error) throw error;
    for (const plantao of data ?? []) {
      for (const usuarioId of [plantao.familia_id, plantao.profissional_id].filter(Boolean)) {
        await this.inserirNotificacao({
          usuario_id: usuarioId,
          plantao_id: plantao.id,
          tipo: 'plantao_iniciando',
          titulo: 'Plantao iniciando em breve',
          mensagem: 'O plantao comeca em menos de uma hora. Confira os detalhes e prepare-se.',
          origem_chave: `plantao-iniciando:${plantao.id}:${usuarioId}`,
        });
      }
    }
  }

  private async notificarEstoqueCritico() {
    const { data, error } = await supabaseAdmin
      .from('alertas_materiais')
      .select('id,material_id')
      .eq('tipo', 'estoque_critico')
      .is('visualizado_em', null)
      .returns<Array<{ id: string; material_id: string }>>();
    if (error) throw error;
    for (const alerta of data ?? []) {
      const { data: material } = await supabaseAdmin
        .from('materiais')
        .select('nome,paciente_id')
        .eq('id', alerta.material_id)
        .maybeSingle<{ nome: string; paciente_id: string }>();
      if (!material) continue;
      const { data: paciente } = await supabaseAdmin
        .from('pacientes')
        .select('familia_id')
        .eq('id', material.paciente_id)
        .maybeSingle<{ familia_id: string }>();
      if (!paciente) continue;
      await this.inserirNotificacao({
        usuario_id: paciente.familia_id,
        tipo: 'estoque_critico',
        titulo: 'Material com estoque critico',
        mensagem: `${material.nome} tem estoque estimado para menos de 3 dias.`,
        payload: { materialId: alerta.material_id, alertaId: alerta.id },
        origem_chave: `estoque-critico:${alerta.id}`,
      });
    }
  }

  private async registrarWhatsAppContatos() {
    const desde = new Date(Date.now() - 7 * 24 * 60 * 60_000).toISOString();
    const { data, error } = await supabaseAdmin
      .from('notificacoes')
      .select('id,usuario_id,plantao_id,tipo,titulo,mensagem')
      .in('tipo', ['checkin_realizado', 'intercorrencia_registrada'])
      .gte('criado_em', desde)
      .returns<NotificacaoWorkerRow[]>();
    if (error) throw error;
    for (const item of data ?? []) {
      const campo =
        item.tipo === 'checkin_realizado' ? 'receber_checkin' : 'receber_intercorrencia';
      const { data: contatos } = await supabaseAdmin
        .from('contatos_externos_familia')
        .select('id,telefone')
        .eq('familia_id', item.usuario_id)
        .eq(campo, true)
        .returns<Array<{ id: string; telefone: string }>>();
      for (const contato of contatos ?? []) {
        await supabaseAdmin.from('notificacoes_whatsapp').upsert(
          {
            notificacao_id: item.id,
            contato_id: contato.id,
            telefone: contato.telefone,
            template: item.tipo,
            parametros: { titulo: item.titulo, mensagem: item.mensagem },
            status: 'stub',
            origem_chave: `contato:${item.id}:${contato.id}`,
          },
          { onConflict: 'origem_chave', ignoreDuplicates: true },
        );
      }
    }
  }

  private async registrarUrgencias() {
    const agora = new Date();
    const limite = new Date(agora.getTime() + 12 * 60 * 60_000);
    const { data, error } = await supabaseAdmin
      .from('plantoes')
      .select('id,familia_id,profissional_id,status,inicio')
      .gte('inicio', agora.toISOString())
      .lte('inicio', limite.toISOString())
      .in('status', [
        'vago',
        'convite_enviado',
        'interesse_manifestado',
        'em_negociacao',
        'agendado',
      ])
      .returns<PlantaoWorkerRow[]>();
    if (error) throw error;
    for (const plantao of data ?? []) {
      const destinatarios = [plantao.familia_id, plantao.profissional_id].filter(
        (id): id is string => Boolean(id),
      );
      for (const usuarioId of destinatarios) await this.registrarUrgencia(plantao, usuarioId);
    }
  }

  private async registrarUrgencia(plantao: PlantaoWorkerRow, usuarioId: string) {
    await this.inserirNotificacao({
      usuario_id: usuarioId,
      plantao_id: plantao.id,
      tipo: 'plantao_iniciando',
      titulo: 'Plantao urgente nas proximas 12 horas',
      mensagem: 'Confira agora os detalhes e a situacao deste plantao urgente.',
      origem_chave: `urgencia:${plantao.id}:${usuarioId}`,
    });
    const telefone = await this.telefoneUsuario(usuarioId);
    if (!telefone) return;
    await supabaseAdmin.from('notificacoes_whatsapp').upsert(
      {
        telefone,
        template: 'plantao_urgente',
        parametros: { plantaoId: plantao.id },
        status: 'stub',
        origem_chave: `urgencia:${plantao.id}:${usuarioId}`,
      },
      { onConflict: 'origem_chave', ignoreDuplicates: true },
    );
  }

  private async telefoneUsuario(usuarioId: string) {
    for (const tabela of ['perfis_familia', 'perfis_profissional']) {
      const { data } = await supabaseAdmin
        .from(tabela)
        .select('telefone')
        .eq('usuario_id', usuarioId)
        .maybeSingle<{ telefone: string | null }>();
      if (data?.telefone) return data.telefone.replace(/\D/g, '');
    }
    return null;
  }

  private async gerarResumosDiarios() {
    const { error } = await supabaseAdmin.rpc('gerar_resumos_diarios_email', {
      p_agora: new Date().toISOString(),
    });
    if (error) throw error;
  }

  private async inserirNotificacao(payload: Record<string, unknown>) {
    const { error } = await supabaseAdmin
      .from('notificacoes')
      .upsert(payload, { onConflict: 'origem_chave', ignoreDuplicates: true });
    if (error) throw error;
  }
}

export function startNotificacoesWorker() {
  if (!env.NOTIFICACOES_WORKER_ENABLED) return null;
  const worker = new NotificacoesWorker();
  worker.start();
  logger.info('Worker de notificacoes avancadas iniciado');
  return worker;
}
