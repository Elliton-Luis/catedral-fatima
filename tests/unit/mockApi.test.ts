import { beforeEach, describe, expect, it } from 'vitest';
import { createSeedDatabase } from '../../src/domain/seed';
import { fromBahiaDateTime, toBahiaIso } from '../../src/domain/dateUtils';
import { createMemoryRepository } from '../../src/services/storageRepository';
import { MockApiError, MockApiService } from '../../src/services/mockApi';

describe('MockApiService — fluxos críticos, permissões e automações', () => {
  const fixedNow = fromBahiaDateTime('2026-12-08', '10:00'); // terça-feira
  let api: MockApiService;

  beforeEach(() => {
    const db = createSeedDatabase(fixedNow);
    db.demoClock = { offsetMs: 0, baseIso: toBahiaIso(fixedNow) };
    const repo = createMemoryRepository(db);
    api = new MockApiService({ latencyMs: 0, repository: repo });
  });

  it('Cenário A: secretária confirma confissão de amanhã com sacerdote e reflete na interface pública', async () => {
    await api.loginWithPasskeyDemo('secretaria');
    const dash = await api.getAdminDashboard();
    expect(dash.pendingConfirmations.length).toBeGreaterThanOrEqual(1);

    const tomorrowConf = dash.pendingConfirmations[0]!;
    await api.confirmConfessionOccurrence({
      occurrenceId: tomorrowConf.id,
      decision: 'yes',
      priestIds: ['priest_jose'],
    });

    const pub = await api.getPublicOverview();
    expect(pub.nextConfession?.id).toBe(tomorrowConf.id);
    expect(pub.nextConfession?.effectiveStatus).toBe('confirmada');
    expect(pub.nextConfession?.priestIds).toEqual(['priest_jose']);
  });

  it('Cenário B: fechamento excepcional aparece na página pública e expira automaticamente', async () => {
    await api.loginWithPasskeyDemo('secretaria');
    await api.updateOpeningStatus({
      kind: 'exceptional_closed',
      expiresAt: '2026-12-08T12:00:00-03:00',
      reason: 'Limpeza do templo',
    });

    const pubDuring = await api.getPublicOverview();
    expect(pubDuring.openingStatus.status).toBe('fechada_excepcionalmente');
    expect(pubDuring.openingStatus.reason).toBe('Limpeza do templo');

    // Avança 2h10 (para 12:10, ainda dentro do horário habitual 07:00-12:30)
    await api.advanceDemoTime(130 * 60 * 1000);
    const pubAfter = await api.getPublicOverview();
    expect(pubAfter.openingStatus.status).toBe('abertura_prevista');
    expect(pubAfter.openingStatus.isHumanConfirmed).toBe(false);
  });

  it('Cenário C: cancelamento de uma ocorrência mantém ocorrências futuras inalteradas', async () => {
    await api.loginWithPasskeyDemo('secretaria');
    const calBefore = await api.getCalendarMonth(2026, 12);
    const masses = calBefore.occurrences.filter((o) => o.recurringEventId === 'rec_missa_noite');
    expect(masses.length).toBeGreaterThan(2);

    const target = masses[0]!;
    const nextOne = masses[1]!;

    await api.cancelOccurrence(target.id, 'Evento diocesano');

    const calAfter = await api.getCalendarMonth(2026, 12);
    const targetAfter = calAfter.occurrences.find((o) => o.id === target.id);
    const nextAfter = calAfter.occurrences.find((o) => o.id === nextOne.id);

    expect(targetAfter?.effectiveStatus).toBe('cancelada');
    expect(nextAfter?.effectiveStatus).not.toBe('cancelada');
  });

  it('Cenário D: aviso importante aparece no topo e sai após expirar', async () => {
    await api.loginWithPasskeyDemo('secretaria');
    const { announcement } = await api.publishAnnouncement({
      title: 'Missa Campal',
      content: 'Celebração na praça às 19h.',
      important: true,
      expiresAt: '2026-12-09T23:59:00-03:00',
    });

    const pubBefore = await api.getPublicOverview();
    expect(pubBefore.urgentAnnouncements.some((a) => a.id === announcement.id)).toBe(true);

    // Avança 3 dias
    await api.advanceDemoTime(3 * 24 * 60 * 60 * 1000);
    const pubAfter = await api.getPublicOverview();
    expect(pubAfter.urgentAnnouncements.some((a) => a.id === announcement.id)).toBe(false);
  });

  it('Cenário F: confissão não confirmada permanece como aguardando confirmação', async () => {
    const pub = await api.getPublicOverview();
    expect(pub.nextConfession?.effectiveStatus).toBe('aguardando_confirmacao');
  });

  it('Cenário G e RBAC: somente administrador restaura versão anterior de aviso', async () => {
    await api.loginWithPasskeyDemo('secretaria');
    const { announcement } = await api.publishAnnouncement({
      title: 'Aviso Original',
      content: 'Texto correto original.',
      important: true,
    });
    const originalVersionId = announcement.versions[0]!.versionId;

    await api.updateAnnouncement(announcement.id, {
      title: 'Aviso Errado',
      content: 'Texto alterado incorretamente.',
      important: true,
    });

    // Secretaria não tem permissão de restauração
    await expect(
      api.restoreAnnouncementVersion(announcement.id, originalVersionId)
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    // Administrador restaura a versão anterior
    await api.loginWithPasskeyDemo('admin');
    await api.restoreAnnouncementVersion(announcement.id, originalVersionId);

    const pub = await api.getPublicOverview();
    const restored = pub.urgentAnnouncements.find((a) => a.id === announcement.id);
    expect(restored?.title).toBe('Aviso Original');
    expect(restored?.content).toBe('Texto correto original.');
  });

  it('alteração recorrente para futuros preserva o histórico das ocorrências anteriores', async () => {
    await api.loginWithPasskeyDemo('secretaria');
    await api.updateOccurrence({
      occurrenceId: 'occ_rec_missa_noite_2026-12-10',
      scope: 'future',
      startTime: '19:30',
      endTime: '20:30',
    });

    const cal = await api.getCalendarMonth(2026, 12);
    const pastMass = cal.occurrences.find(
      (o) => o.date === '2026-12-08' && o.title === 'Santa Missa'
    );
    const futureMass = cal.occurrences.find(
      (o) => o.date === '2026-12-11' && o.title === 'Santa Missa'
    );

    expect(pastMass?.startTime).toBe('19:00');
    expect(futureMass?.startTime).toBe('19:30');
  });

  it('simulação de falha de comunicação retorna erro controlado', async () => {
    api.setSimulateFailure(true);
    await expect(api.getPublicOverview()).rejects.toBeInstanceOf(MockApiError);
    await expect(api.getPublicOverview()).rejects.toMatchObject({ code: 'NETWORK_SIMULATED' });
  });

  it('suporta múltiplas igrejas isoladas via JSON e exportação/importação de configuração', async () => {
    const { churches, activeChurchId } = await api.getChurches();
    expect(churches.length).toBeGreaterThanOrEqual(3);
    expect(activeChurchId).toBe('catedral-fatima');

    await api.switchChurch('perpetuo-socorro');
    const pubPerpetuo = await api.getPublicOverview();
    expect(pubPerpetuo.settings.cathedralName).toContain('Perpétuo Socorro');

    await api.loginWithPasskeyDemo('admin');
    const exported = await api.exportChurchJson();
    const parsed = JSON.parse(exported) as { settings: { cathedralName: string } };
    parsed.settings.cathedralName = 'Paróquia Personalizada via JSON';

    await api.importChurchJson(JSON.stringify(parsed));
    const afterImport = await api.getPublicOverview();
    expect(afterImport.settings.cathedralName).toBe('Paróquia Personalizada via JSON');

    // Volta para a Catedral e confirma isolamento total
    await api.switchChurch('catedral-fatima');
    const pubCatedral = await api.getPublicOverview();
    expect(pubCatedral.settings.cathedralName).toBe('Catedral Nossa Senhora de Fátima');
  });
  it('cadastra missa avulsa em outro local, confirmada e visível para os fiéis', async () => {
    await api.loginWithPasskeyDemo('secretaria');
    const { occurrence, auditId } = await api.createSingleOccurrence({
      title: 'Missa de Finados',
      category: 'missa',
      date: '2026-12-10',
      startTime: '10:00',
      endTime: '11:00',
      location: 'Comunidade São Cristóvão',
      priestIds: ['priest_jose'],
    });
    expect(occurrence.status).toBe('confirmada');

    const month = await api.getCalendarMonth(2026, 12);
    const found = month.occurrences.find((o) => o.id === occurrence.id);
    expect(found?.location).toBe('Comunidade São Cristóvão');
    expect(found?.effectiveStatus).toBe('confirmada');
    expect(found?.isPendingAction).toBe(false);

    expect(await api.getKnownLocations()).toContain('Comunidade São Cristóvão');

    await api.undoAuditLog(auditId);
    const afterUndo = await api.getCalendarMonth(2026, 12);
    expect(afterUndo.occurrences.some((o) => o.id === occurrence.id)).toBe(false);
  });

  it('recusa atividade avulsa no passado, sem local ou com horário invertido', async () => {
    await api.loginWithPasskeyDemo('secretaria');
    const base = {
      title: 'Confissões',
      category: 'confissao' as const,
      date: '2026-12-09',
      startTime: '08:00',
      endTime: '10:00',
      location: 'Catedral',
    };
    await expect(api.createSingleOccurrence({ ...base, date: '2026-12-01' })).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(api.createSingleOccurrence({ ...base, location: '  ' })).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(api.createSingleOccurrence({ ...base, endTime: '07:00' })).rejects.toMatchObject({ code: 'VALIDATION' });
  });
});
