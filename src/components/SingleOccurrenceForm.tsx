import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import type { EventCategory, Priest } from '../domain/models';
import { capitalize, formatFullDateBr, formatTimeBr, timeToMinutes } from '../domain/dateUtils';
import { formatPriestName } from '../domain/rules';
import { mockApi, MockApiError } from '../services/mockApi';
import { useCathedral } from '../services/CathedralContext';

const KINDS: { category: EventCategory; label: string; defaultTitle: string; minutes: number }[] = [
  { category: 'missa', label: 'Missa', defaultTitle: 'Santa Missa', minutes: 60 },
  { category: 'confissao', label: 'Confissões', defaultTitle: 'Confissões', minutes: 120 },
  { category: 'adoracao', label: 'Adoração', defaultTitle: 'Adoração ao Santíssimo', minutes: 60 },
  { category: 'outra', label: 'Outra atividade', defaultTitle: '', minutes: 60 },
];

function addMinutes(hhmm: string, minutes: number): string {
  const total = Math.min(timeToMinutes(hhmm) + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

interface Props {
  initialDate: string;
  onDone: (createdDate?: string) => void;
}

/** Cadastro de missa ou atividade avulsa (somente em um dia). */
export function SingleOccurrenceForm({ initialDate, onDone }: Props) {
  const { isOnline, showToast } = useCathedral();
  const [kindIdx, setKindIdx] = useState(0);
  const [title, setTitle] = useState(KINDS[0]!.defaultTitle);
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [endTouched, setEndTouched] = useState(false);
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [priests, setPriests] = useState<Priest[]>([]);
  const [priestIds, setPriestIds] = useState<string[]>([]);
  const [knownLocations, setKnownLocations] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([mockApi.getPriests(), mockApi.getKnownLocations()])
      .then(([priestList, locations]) => {
        if (!active) return;
        setPriests(priestList.filter((p) => p.active));
        setKnownLocations(locations);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const kind = KINDS[kindIdx]!;

  const chooseKind = (idx: number) => {
    const next = KINDS[idx]!;
    // Só troca o nome se a pessoa ainda não escreveu um nome próprio.
    if (KINDS.some((k) => k.defaultTitle === title) || !title.trim()) setTitle(next.defaultTitle);
    if (!endTouched) setEndTime(addMinutes(startTime, next.minutes));
    setKindIdx(idx);
  };

  const changeStart = (value: string) => {
    setStartTime(value);
    if (!endTouched && value) setEndTime(addMinutes(value, kind.minutes));
  };

  const togglePriest = (id: string) =>
    setPriestIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));

  const handleSave = async () => {
    setSaving(true);
    try {
      const { auditId } = await mockApi.createSingleOccurrence({
        title,
        category: kind.category,
        date,
        startTime,
        endTime,
        location,
        priestIds,
        notes,
      });
      showToast(`${title.trim()} cadastrada e já visível para os fiéis.`, 'success', auditId);
      onDone(date);
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Erro ao cadastrar a atividade.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg';
  const choiceClass = (selected: boolean) =>
    `min-h-[56px] rounded-2xl border-2 px-4 py-3 text-left text-base font-bold ${
      selected
        ? 'border-[#1B3B6F] bg-[#E9EFF7] text-[#1B3B6F]'
        : 'border-[#E3DDD1] bg-white text-[#1D2430] hover:bg-[#FAF8F3]'
    }`;

  return (
    <section className="rounded-3xl border-2 border-[#1B3B6F] bg-white p-6 space-y-6">
      <div>
        <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
          Cadastrar missa ou atividade em um dia
        </h2>
        <p className="text-base text-[#4B5565] mt-1">
          Vale somente para o dia escolhido. A programação de toda semana continua igual.
        </p>
      </div>

      <fieldset className="space-y-2.5">
        <legend className="text-lg font-bold text-[#1D2430]">O que vai acontecer?</legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {KINDS.map((k, idx) => (
            <button
              key={k.category}
              type="button"
              aria-pressed={idx === kindIdx}
              onClick={() => chooseKind(idx)}
              className={choiceClass(idx === kindIdx)}
            >
              {k.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block space-y-1">
        <span className="text-base font-bold">Nome que os fiéis vão ver</span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: Missa de Finados"
          className={inputClass}
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="block space-y-1">
          <span className="text-base font-bold">Dia</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className="text-base font-bold">Começa às</span>
          <input type="time" value={startTime} onChange={(e) => changeStart(e.target.value)} className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className="text-base font-bold">Termina às</span>
          <input
            type="time"
            value={endTime}
            onChange={(e) => {
              setEndTime(e.target.value);
              setEndTouched(true);
            }}
            className={inputClass}
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-base font-bold">Local</span>
        <input
          type="text"
          list="locais-conhecidos"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ex.: Comunidade São Cristóvão"
          className={inputClass}
        />
        <datalist id="locais-conhecidos">
          {knownLocations.map((loc) => (
            <option key={loc} value={loc} />
          ))}
        </datalist>
        <span className="block text-sm text-[#4B5565]">
          Escreva um local novo ou escolha um que já foi usado.
        </span>
      </label>

      {priests.length > 0 && (
        <fieldset className="space-y-2.5">
          <legend className="text-lg font-bold text-[#1D2430]">Sacerdote (opcional)</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {priests.map((priest) => {
              const selected = priestIds.includes(priest.id);
              return (
                <button
                  key={priest.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => togglePriest(priest.id)}
                  className={`${choiceClass(selected)} flex items-center justify-between gap-3`}
                >
                  <span className="text-lg">{formatPriestName(priest)}</span>
                  {selected && <Check className="h-6 w-6 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <label className="block space-y-1">
        <span className="text-base font-bold">Observação para os fiéis (opcional)</span>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex.: Missa em intenção dos falecidos"
          className={inputClass}
        />
      </label>

      {title.trim() && date && location.trim() && (
        <p className="rounded-2xl bg-[#FAF8F3] border border-[#E3DDD1] p-4 text-lg text-[#1D2430]">
          Os fiéis verão: <strong>{title.trim()}</strong> — {capitalize(formatFullDateBr(date))}, das{' '}
          {formatTimeBr(startTime)} às {formatTimeBr(endTime)}, em <strong>{location.trim()}</strong>.
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={saving || !isOnline}
          onClick={() => void handleSave()}
          className="min-h-[56px] rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white hover:bg-[#132B52] disabled:opacity-50"
        >
          Publicar
        </button>
        <button
          type="button"
          onClick={() => onDone()}
          className="min-h-[56px] rounded-2xl border border-[#E3DDD1] px-6 py-3 text-lg font-semibold text-[#4B5565]"
        >
          Voltar
        </button>
      </div>
    </section>
  );
}
