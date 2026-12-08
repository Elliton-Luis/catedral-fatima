import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Plus, Save, UserPlus, Users } from 'lucide-react';
import type {
  DayOfWeek,
  EventCategory,
  OpeningSchedule,
  Priest,
  PriestTitle,
  RecurringEvent,
} from '../../domain/models';
import { capitalize, DAY_NAMES_FULL, DAY_NAMES_SHORT, formatTimeBr } from '../../domain/dateUtils';
import { CATEGORY_LABELS, formatPriestName } from '../../domain/rules';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

type TabKey = 'atividades' | 'funcionamento' | 'sacerdotes';

const ALL_DAYS: DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

export function AdminSchedulesPage() {
  const { isOnline, revision, showToast } = useCathedral();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('aba') as TabKey) || 'atividades';
  const [tab, setTab] = useState<TabKey>(
    initialTab === 'funcionamento' || initialTab === 'sacerdotes' ? initialTab : 'atividades'
  );

  const [recurring, setRecurring] = useState<RecurringEvent[]>([]);
  const [schedules, setSchedules] = useState<OpeningSchedule[]>([]);
  const [priests, setPriests] = useState<Priest[]>([]);

  // New recurring event form
  const [showNewRec, setShowNewRec] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recCategory, setRecCategory] = useState<EventCategory>('missa');
  const [recDays, setRecDays] = useState<DayOfWeek[]>([1, 3, 5]);
  const [recStart, setRecStart] = useState('19:00');
  const [recEnd, setRecEnd] = useState('20:00');
  const [recLocation, setRecLocation] = useState('Nave Principal da Catedral');
  const [recRequiresConfirm, setRecRequiresConfirm] = useState(false);

  // New/Edit priest form
  const [priestTitle, setPriestTitle] = useState<PriestTitle>('Pe.');
  const [priestName, setPriestName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      mockApi.getRecurringEvents(),
      mockApi.getOpeningSchedules(),
      mockApi.getPriests(),
    ]).then(([recs, scheds, priestList]) => {
      if (!active) return;
      setRecurring(recs);
      setSchedules(scheds);
      setPriests(priestList);
    });
    return () => {
      active = false;
    };
  }, [revision]);

  const switchTab = (next: TabKey) => {
    setTab(next);
    setSearchParams({ aba: next }, { replace: true });
  };

  const toggleDay = (d: DayOfWeek) => {
    setRecDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const handleCreateRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { auditId } = await mockApi.createRecurringEvent({
        title: recTitle,
        category: recCategory,
        daysOfWeek: recDays,
        startTime: recStart,
        endTime: recEnd,
        location: recLocation,
        defaultPriestIds: [],
        requiresConfirmation: recCategory === 'confissao' ? true : recRequiresConfirm,
      });
      showToast('Horário habitual cadastrado com sucesso.', 'success', auditId);
      setShowNewRec(false);
      setRecTitle('');
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Erro ao cadastrar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRecActive = async (id: string) => {
    try {
      const { auditId } = await mockApi.toggleRecurringEventActive(id);
      showToast('Programação atualizada.', 'success', auditId);
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Erro ao atualizar.', 'error');
    }
  };

  const handleSaveOpeningSchedule = async (sched: OpeningSchedule) => {
    try {
      const { auditId } = await mockApi.updateOpeningSchedule(sched);
      showToast('Horário de funcionamento salvo.', 'success', auditId);
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Erro ao salvar.', 'error');
    }
  };

  const handleAddPriest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priestName.trim()) return;
    setSaving(true);
    try {
      const { auditId } = await mockApi.savePriest({
        title: priestTitle,
        name: priestName.trim(),
        active: true,
      });
      showToast('Sacerdote cadastrado com sucesso.', 'success', auditId);
      setPriestName('');
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Erro ao cadastrar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePriest = async (p: Priest) => {
    try {
      const { auditId } = await mockApi.savePriest({
        id: p.id,
        title: p.title,
        name: p.name,
        photoUrl: p.photoUrl,
        active: !p.active,
      });
      showToast(
        p.active ? 'Sacerdote marcado como inativo.' : 'Sacerdote reativado.',
        'success',
        auditId
      );
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Erro ao atualizar.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          Alterar horários habituais
        </h1>
        <p className="text-lg text-[#4B5565] mt-1">
          Cadastre uma única vez. O sistema gera automaticamente todas as semanas.
        </p>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {(
          [
            { id: 'atividades', label: 'Missas e atividades' },
            { id: 'funcionamento', label: 'Abertura da Catedral' },
            { id: 'sacerdotes', label: 'Sacerdotes' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => switchTab(item.id)}
            className={`min-h-[56px] rounded-2xl border-2 px-4 py-3 text-lg font-bold ${
              tab === item.id
                ? 'border-[#1B3B6F] bg-[#1B3B6F] text-white'
                : 'border-[#E3DDD1] bg-white text-[#1D2430] hover:bg-[#FAF8F3]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Recurring Events */}
      {tab === 'atividades' && (
        <div className="space-y-5">
          <button
            type="button"
            disabled={!isOnline}
            onClick={() => setShowNewRec((v) => !v)}
            className="min-h-[56px] rounded-2xl bg-[#1B3B6F] px-5 py-3 text-lg font-bold text-white hover:bg-[#132B52] disabled:opacity-50 inline-flex items-center gap-2"
          >
            <Plus className="h-6 w-6" aria-hidden="true" />
            <span>{showNewRec ? 'Fechar formulário' : 'Cadastrar novo horário habitual'}</span>
          </button>

          {showNewRec && (
            <form
              onSubmit={(e) => void handleCreateRecurring(e)}
              className="rounded-3xl border-2 border-[#1B3B6F] bg-white p-6 space-y-5"
            >
              <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
                Nova atividade semanal
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-base font-bold">Nome da atividade</span>
                  <input
                    type="text"
                    required
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                    placeholder="Ex.: Terço dos Homens"
                    className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-base font-bold">Tipo</span>
                  <select
                    value={recCategory}
                    onChange={(e) => setRecCategory(e.target.value as EventCategory)}
                    className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] bg-white px-4 text-lg"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-base font-bold">Dias da semana</span>
                <div className="flex flex-wrap gap-2">
                  {ALL_DAYS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={recDays.includes(d)}
                      onClick={() => toggleDay(d)}
                      className={`min-h-[48px] min-w-[60px] rounded-xl border-2 px-3 py-2 text-base font-bold ${
                        recDays.includes(d)
                          ? 'border-[#1B3B6F] bg-[#1B3B6F] text-white'
                          : 'border-[#E3DDD1] bg-[#FAF8F3] text-[#1D2430]'
                      }`}
                    >
                      {DAY_NAMES_SHORT[d]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-base font-bold">Início</span>
                  <input
                    type="time"
                    value={recStart}
                    onChange={(e) => setRecStart(e.target.value)}
                    className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-3 text-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-base font-bold">Término</span>
                  <input
                    type="time"
                    value={recEnd}
                    onChange={(e) => setRecEnd(e.target.value)}
                    className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-3 text-lg"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-base font-bold">Local</span>
                <input
                  type="text"
                  value={recLocation}
                  onChange={(e) => setRecLocation(e.target.value)}
                  className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg"
                />
              </label>

              <label className="flex items-center gap-3 min-h-[48px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={recCategory === 'confissao' ? true : recRequiresConfirm}
                  onChange={(e) => setRecRequiresConfirm(e.target.checked)}
                  className="h-6 w-6 accent-[#1B3B6F]"
                />
                <span className="text-base font-semibold">
                  Pedir confirmação da secretaria na véspera
                </span>
              </label>

              <button
                type="submit"
                disabled={saving || !isOnline}
                className="w-full min-h-[60px] rounded-2xl bg-[#1B3B6F] px-6 py-3.5 text-xl font-bold text-white hover:bg-[#132B52]"
              >
                {saving ? 'Salvando...' : 'Salvar horário habitual'}
              </button>
            </form>
          )}

          <div className="space-y-3">
            {recurring.map((rec) => (
              <article
                key={rec.id}
                className="rounded-2xl border border-[#E3DDD1] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#8C6520]">
                      {CATEGORY_LABELS[rec.category]}
                    </span>
                    {!rec.active && (
                      <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-700">
                        Pausada
                      </span>
                    )}
                    {rec.effectiveUntil && (
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-600">
                        Encerrada em {rec.effectiveUntil}
                      </span>
                    )}
                  </div>
                  <h3 className="font-heading text-2xl font-bold text-[#1D2430]">{rec.title}</h3>
                  <p className="text-base text-[#4B5565]">
                    {rec.daysOfWeek.map((d) => DAY_NAMES_SHORT[d]).join(', ')} ·{' '}
                    {formatTimeBr(rec.startTime)} às {formatTimeBr(rec.endTime)} · {rec.location}
                  </p>
                </div>

                {!rec.effectiveUntil && (
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => void handleToggleRecActive(rec.id)}
                    className="min-h-[48px] shrink-0 rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3] disabled:opacity-50"
                  >
                    {rec.active ? 'Pausar' : 'Reativar'}
                  </button>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Opening Schedules */}
      {tab === 'funcionamento' && (
        <div className="space-y-4">
          <p className="text-base text-[#4B5565] flex items-center gap-2">
            <Clock className="h-5 w-5 text-[#A67C2E]" aria-hidden="true" />
            <span>Horários habituais em que a Catedral abre ao longo da semana.</span>
          </p>
          {schedules.map((sched, idx) => (
            <div
              key={sched.id}
              className="rounded-2xl border border-[#E3DDD1] bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
                  {capitalize(DAY_NAMES_FULL[sched.dayOfWeek])}
                </h2>
                <label className="flex items-center gap-2 min-h-[44px] cursor-pointer text-base font-semibold">
                  <input
                    type="checkbox"
                    checked={sched.closedAllDay}
                    onChange={(e) => {
                      const next = [...schedules];
                      next[idx] = { ...sched, closedAllDay: e.target.checked };
                      setSchedules(next);
                    }}
                    className="h-5 w-5 accent-[#1B3B6F]"
                  />
                  <span>Fechada o dia todo</span>
                </label>
              </div>

              {!sched.closedAllDay && (
                <div className="space-y-2">
                  {sched.intervals.map((iv, ivIdx) => (
                    <div key={ivIdx} className="flex flex-wrap items-center gap-3">
                      <span className="text-base text-[#4B5565] min-w-[85px]">
                        Período {ivIdx + 1}:
                      </span>
                      <input
                        type="time"
                        aria-label={`Início período ${ivIdx + 1} de ${DAY_NAMES_FULL[sched.dayOfWeek]}`}
                        value={iv.start}
                        onChange={(e) => {
                          const next = [...schedules];
                          const ivs = [...sched.intervals];
                          ivs[ivIdx] = { ...iv, start: e.target.value };
                          next[idx] = { ...sched, intervals: ivs };
                          setSchedules(next);
                        }}
                        className="min-h-[48px] rounded-xl border border-[#C9C0B1] px-3 text-lg"
                      />
                      <span>às</span>
                      <input
                        type="time"
                        aria-label={`Fim período ${ivIdx + 1} de ${DAY_NAMES_FULL[sched.dayOfWeek]}`}
                        value={iv.end}
                        onChange={(e) => {
                          const next = [...schedules];
                          const ivs = [...sched.intervals];
                          ivs[ivIdx] = { ...iv, end: e.target.value };
                          next[idx] = { ...sched, intervals: ivs };
                          setSchedules(next);
                        }}
                        className="min-h-[48px] rounded-xl border border-[#C9C0B1] px-3 text-lg"
                      />
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={!isOnline}
                onClick={() => void handleSaveOpeningSchedule(sched)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1B3B6F] px-4 py-2 text-base font-bold text-white hover:bg-[#132B52] disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Salvar {DAY_NAMES_FULL[sched.dayOfWeek]}</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Priests */}
      {tab === 'sacerdotes' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleAddPriest(e)}
            className="rounded-3xl border border-[#E3DDD1] bg-white p-6 space-y-4"
          >
            <h2 className="font-heading text-2xl font-bold text-[#1B3B6F] flex items-center gap-2">
              <UserPlus className="h-6 w-6" aria-hidden="true" />
              <span>Cadastrar sacerdote</span>
            </h2>
            <p className="text-base text-[#4B5565]">
              Os sacerdotes ativos aparecem como botões grandes na hora de confirmar confissões.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-base font-bold">Tratamento</span>
                <select
                  value={priestTitle}
                  onChange={(e) => setPriestTitle(e.target.value as PriestTitle)}
                  className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] bg-white px-3 text-lg"
                >
                  <option value="Pe.">Pe.</option>
                  <option value="Mons.">Mons.</option>
                  <option value="Dom">Dom</option>
                  <option value="Frei">Frei</option>
                  <option value="Diác.">Diác.</option>
                </select>
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-base font-bold">Nome</span>
                <input
                  type="text"
                  required
                  value={priestName}
                  onChange={(e) => setPriestName(e.target.value)}
                  placeholder="Ex.: Pedro Henrique"
                  className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={saving || !isOnline}
              className="min-h-[56px] rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white hover:bg-[#132B52] disabled:opacity-50"
            >
              Cadastrar sacerdote
            </button>
          </form>

          <section className="space-y-3">
            <h2 className="font-heading text-2xl font-bold text-[#1B3B6F] flex items-center gap-2">
              <Users className="h-6 w-6" aria-hidden="true" />
              <span>Sacerdotes cadastrados</span>
            </h2>
            <div className="space-y-3">
              {priests.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-[#E3DDD1] bg-white p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-12 w-12 rounded-full bg-[#E9EFF7] text-[#1B3B6F] font-bold flex items-center justify-center text-base shrink-0">
                      {p.initials}
                    </span>
                    <div>
                      <p className="text-lg font-bold text-[#1D2430]">{formatPriestName(p)}</p>
                      <p className="text-sm text-[#4B5565]">
                        {p.active ? 'Ativo nas opções de confirmação' : 'Inativo'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => void handleTogglePriest(p)}
                    className="min-h-[48px] rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3] disabled:opacity-50"
                  >
                    {p.active ? 'Desativar' : 'Ativar'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
