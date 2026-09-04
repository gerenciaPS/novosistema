import type { TipoAlertaMaterial } from '@quero-cuidar/shared';

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { supabaseAdmin } from '../../config/supabase';
import { calcularEstoque } from './materiais.service';

interface MaterialWorkerRow {
  id: string;
  quantidade: number;
  validade: string | null;
  consumos_material?: Array<{ quantidade_consumida: number; registrado_em: string }>;
  alertas_materiais?: Array<{
    id: string;
    tipo: TipoAlertaMaterial;
    visualizado_em: string | null;
  }>;
}

const SELECT_WORKER =
  'id,quantidade,validade,consumos_material(quantidade_consumida,registrado_em),' +
  'alertas_materiais(id,tipo,visualizado_em)';

export class MateriaisWorker {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

  start() {
    if (this.timer) return;
    void this.processar();
    this.timer = setInterval(() => void this.processar(), 24 * 60 * 60_000);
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
      const { data, error } = await supabaseAdmin
        .from('materiais')
        .select(SELECT_WORKER)
        .is('deletado_em', null)
        .returns<MaterialWorkerRow[]>();
      if (error) throw error;
      for (const material of data ?? []) await this.processarMaterial(material);
      const { error: recompraError } = await supabaseAdmin.rpc('gerar_lembretes_recompra', {
        p_data: new Date().toISOString().slice(0, 10),
      });
      if (recompraError) throw recompraError;
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'erro desconhecido' },
        'Falha ao atualizar alertas de materiais',
      );
    } finally {
      this.running = false;
    }
  }

  private async processarMaterial(material: MaterialWorkerRow) {
    const estoque = calcularEstoque(
      Number(material.quantidade),
      (material.consumos_material ?? []).map((item) => ({
        quantidade: Number(item.quantidade_consumida),
        registradoEm: item.registrado_em,
      })),
      material.validade,
    );
    const desejados = new Set(estoque.alertas);
    const ativos = (material.alertas_materiais ?? []).filter((item) => !item.visualizado_em);
    const existentes = new Set(ativos.map((item) => item.tipo));
    const encerrar = ativos.filter((item) => !desejados.has(item.tipo)).map((item) => item.id);
    const criar = [...desejados].filter((tipo) => !existentes.has(tipo));

    if (encerrar.length) {
      const { error } = await supabaseAdmin
        .from('alertas_materiais')
        .update({ visualizado_em: new Date().toISOString() })
        .in('id', encerrar);
      if (error) throw error;
    }
    if (criar.length) {
      const { error } = await supabaseAdmin
        .from('alertas_materiais')
        .insert(criar.map((tipo) => ({ material_id: material.id, tipo })));
      if (error) throw error;
    }
  }
}

export function startMateriaisWorker() {
  if (!env.MATERIAIS_WORKER_ENABLED) return null;
  const worker = new MateriaisWorker();
  worker.start();
  logger.info('Worker de alertas de materiais iniciado');
  return worker;
}
