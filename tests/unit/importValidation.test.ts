import { beforeEach, describe, expect, it } from 'vitest';
import { createSeedDatabase, SCHEMA_VERSION } from '../../src/domain/seed';
import { fromBahiaDateTime, toBahiaIso } from '../../src/domain/dateUtils';
import { validateImportedChurchJson } from '../../src/domain/importValidation';
import { createMemoryRepository } from '../../src/services/storageRepository';
import { MockApiError, MockApiService } from '../../src/services/mockApi';

const fixedNow = fromBahiaDateTime('2026-12-08', '10:00');
const opts = { activeChurchId: 'catedral-fatima', schemaVersion: SCHEMA_VERSION };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;

function exported(): Loose {
  return JSON.parse(JSON.stringify(createSeedDatabase(fixedNow)));
}

describe('Validação do JSON importado', () => {
  it('aceita o próprio arquivo exportado', () => {
    const result = validateImportedChurchJson(exported(), opts);
    expect(result.ok).toBe(true);
  });

  it('recusa arquivo de outra igreja', () => {
    const data = exported();
    data.settings.churchId = 'perpetuo-socorro';
    const result = validateImportedChurchJson(data, opts);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('outra igreja');
  });

  it('recusa arquivo de outra versão do sistema', () => {
    const data = exported();
    data.schemaVersion = SCHEMA_VERSION - 1;
    const result = validateImportedChurchJson(data, opts);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('outra versão');
  });

  it('aponta lista ausente, horário invertido e sacerdote inexistente', () => {
    const data = exported();
    delete data.announcements;
    data.recurringEvents[0].startTime = '20:00';
    data.recurringEvents[0].endTime = '19:00';
    data.occurrences[0].priestIds = ['padre_que_nao_existe'];
    const result = validateImportedChurchJson(data, opts);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const all = result.errors.join('\n');
      expect(all).toContain('Avisos');
      expect(all).toContain('precisa ser antes do término');
      expect(all).toContain('padre_que_nao_existe');
    }
  });

  it('limita a quantidade de mensagens de erro', () => {
    const data = exported();
    for (const ev of data.recurringEvents) ev.category = 'invalida';
    const result = validateImportedChurchJson(data, opts);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.length).toBeLessThanOrEqual(5);
  });

  it('ignora campos desconhecidos do arquivo', () => {
    const data = exported();
    data.campoEstranho = 'x';
    const result = validateImportedChurchJson(data, opts);
    expect(result.ok).toBe(true);
    if (result.ok) expect('campoEstranho' in result.data).toBe(false);
  });
});

describe('importChurchJson — integração', () => {
  let api: MockApiService;

  beforeEach(async () => {
    const db = createSeedDatabase(fixedNow);
    db.demoClock = { offsetMs: 0, baseIso: toBahiaIso(fixedNow) };
    api = new MockApiService({ latencyMs: 0, repository: createMemoryRepository(db) });
    await api.loginWithPasskeyDemo('admin');
  });

  it('arquivo inválido não altera nada', async () => {
    const before = await api.exportChurchJson();
    const data = JSON.parse(before) as Loose;
    data.settings.cathedralName = 'Nome Novo';
    data.occurrences[0].date = '08/12/2026';

    await expect(api.importChurchJson(JSON.stringify(data))).rejects.toBeInstanceOf(MockApiError);
    expect(await api.exportChurchJson()).toBe(before);
  });

  it('preserva acessos e histórico desta instalação', async () => {
    const data = JSON.parse(await api.exportChurchJson()) as Loose;
    data.users = [];
    data.auditLogs = [];
    data.settings.cathedralName = 'Nome Novo';

    await api.importChurchJson(JSON.stringify(data));
    const users = await api.getUsers();
    expect(users.length).toBeGreaterThan(0);
    const logs = await api.getAuditLogs();
    expect(logs[0]?.summary).toContain('Importou');
    expect((await api.getSettings()).cathedralName).toBe('Nome Novo');
  });
});
