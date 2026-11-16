import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { env } from './config/env';
import { admissoesRoutes } from './modules/admissoes/admissoes.routes';
import { avaliacoesRoutes } from './modules/avaliacoes/avaliacoes.routes';
import { authRoutes } from './modules/auth/auth.routes';
import { calendarioRoutes } from './modules/calendario/calendario.routes';
import { cadastrosEmpresaRoutes } from './modules/cadastros-empresa/cadastros-empresa.routes';
import { healthRoutes } from './modules/health/health.routes';
import { gestaoEscalaRoutes } from './modules/gestao-escala/gestao-escala.routes';
import { materiaisRoutes } from './modules/materiais/materiais.routes';
import { notificacoesRoutes } from './modules/notificacoes/notificacoes.routes';
import { perfilRoutes } from './modules/perfil/perfil.routes';
import { financeiroRoutes } from './modules/financeiro/financeiro.routes';
import { pacientesRoutes } from './modules/pacientes/pacientes.routes';
import { asaasWebhookRoutes, pagamentosRoutes } from './modules/pagamentos/pagamentos.routes';
import { profissionaisRoutes } from './modules/profissionais/profissionais.routes';
import { plantoesRoutes } from './modules/plantoes/plantoes.routes';
import { presencaRoutes } from './modules/presenca/presenca.routes';
import { prontuariosRoutes } from './modules/prontuarios/prontuarios.routes';
import { errorHandler } from './shared/middlewares/error-handler';
import { apiRateLimit } from './shared/middlewares/rate-limit';
import { requestLogger } from './shared/middlewares/request-logger';
import { netlifyProxyGuard } from './shared/middlewares/netlify-proxy-guard';

export function createApp() {
  const app = express();
  const localFrontendOrigins =
    env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'];
  const allowedFrontendOrigins = [
    env.FRONTEND_URL,
    ...env.FRONTEND_ADDITIONAL_ORIGINS,
    ...localFrontendOrigins,
  ];

  app.use(helmet());
  app.use(
    cors({
      origin: [...new Set(allowedFrontendOrigins)],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);
  app.use(asaasWebhookRoutes);
  app.use(
    '/api/v1',
    netlifyProxyGuard,
    apiRateLimit,
    admissoesRoutes,
    avaliacoesRoutes,
    healthRoutes,
    authRoutes,
    cadastrosEmpresaRoutes,
    calendarioRoutes,
    gestaoEscalaRoutes,
    perfilRoutes,
    financeiroRoutes,
    materiaisRoutes,
    notificacoesRoutes,
    pacientesRoutes,
    profissionaisRoutes,
    plantoesRoutes,
    presencaRoutes,
    prontuariosRoutes,
    pagamentosRoutes,
  );
  app.use(errorHandler);

  return app;
}
