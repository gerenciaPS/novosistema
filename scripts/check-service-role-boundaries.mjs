import fs from 'node:fs';
import path from 'node:path';

const sourceRoot = path.resolve('apps/backend/src');
const legacyAllowlist = new Set([]);
const trustedPrivilegedBoundaries = new Set([
  'modules/auth/auth-mfa-recovery-command.service.ts',
  'modules/gestao-escala/gestao-escala-command.service.ts',
  'modules/pagamentos/pagamentos-command.service.ts',
  'modules/pagamentos/pagamentos-webhook.service.ts',
]);
const privilegedPattern = /\bsupabaseAdmin\b|\bSUPABASE_SERVICE_ROLE_KEY\b/;

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') return [];
      return sourceFiles(absolute);
    }
    return entry.name.endsWith('.ts') ? [absolute] : [];
  });
}

const privilegedFiles = sourceFiles(sourceRoot)
  .filter((file) => privilegedPattern.test(fs.readFileSync(file, 'utf8')))
  .map((file) => path.relative(sourceRoot, file))
  .filter(
    (file) =>
      !file.startsWith('config/') && !file.endsWith('-worker.ts') && !file.endsWith('.worker.ts'),
  );

const unexpected = privilegedFiles.filter(
  (file) => !legacyAllowlist.has(file) && !trustedPrivilegedBoundaries.has(file),
);
const stale = [...legacyAllowlist].filter((file) => !privilegedFiles.includes(file));
const staleTrusted = [...trustedPrivilegedBoundaries].filter(
  (file) => !privilegedFiles.includes(file),
);

if (unexpected.length || stale.length || staleTrusted.length) {
  if (unexpected.length) {
    console.error(`Uso privilegiado novo fora da allowlist:\n- ${unexpected.join('\n- ')}`);
  }
  if (stale.length) {
    console.error(`Remova da allowlist os arquivos ja endurecidos:\n- ${stale.join('\n- ')}`);
  }
  if (staleTrusted.length) {
    console.error(
      `Remova as fronteiras internas sem uso privilegiado:\n- ${staleTrusted.join('\n- ')}`,
    );
  }
  process.exit(1);
}

console.log(
  `Fronteira service_role validada; ${trustedPrivilegedBoundaries.size} fronteiras internas e ` +
    `${legacyAllowlist.size} pontos legados inventariados.`,
);
