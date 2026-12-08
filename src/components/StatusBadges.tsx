import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lock,
  XCircle,
} from 'lucide-react';
import type { ComputedOccurrence, ComputedOpeningStatus } from '../domain/models';

export function OpeningStatusBadge({
  status,
  large = false,
}: {
  status: ComputedOpeningStatus;
  large?: boolean;
}) {
  const base = large
    ? 'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold border'
    : 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border';

  switch (status) {
    case 'aberta_confirmada':
      return (
        <span className={`${base} bg-emerald-50 text-emerald-900 border-emerald-300`}>
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>Aberta — confirmada pela secretaria</span>
        </span>
      );
    case 'fechada_confirmada':
      return (
        <span className={`${base} bg-slate-100 text-slate-900 border-slate-300`}>
          <Lock className="h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
          <span>Fechada — confirmada pela secretaria</span>
        </span>
      );
    case 'fechada_excepcionalmente':
      return (
        <span className={`${base} bg-amber-50 text-amber-950 border-amber-400`}>
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>Fechada excepcionalmente</span>
        </span>
      );
    case 'abertura_prevista':
      return (
        <span className={`${base} bg-sky-50 text-sky-950 border-sky-300`}>
          <Clock className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
          <span>Abertura prevista pelo horário habitual</span>
        </span>
      );
    case 'fechamento_previsto':
      return (
        <span className={`${base} bg-stone-100 text-stone-800 border-stone-300`}>
          <Clock className="h-4 w-4 shrink-0 text-stone-600" aria-hidden="true" />
          <span>Fechamento previsto pelo horário habitual</span>
        </span>
      );
    case 'horario_nao_confirmado':
      return (
        <span className={`${base} bg-amber-50 text-amber-900 border-amber-300`}>
          <HelpCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>Horário não confirmado</span>
        </span>
      );
  }
}

export function OccurrenceStatusBadge({
  occurrence,
}: {
  occurrence: Pick<
    ComputedOccurrence,
    'effectiveStatus' | 'wasConfirmedBeforeEnding' | 'requiresConfirmation'
  >;
}) {
  const base =
    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border';

  switch (occurrence.effectiveStatus) {
    case 'confirmada':
      return (
        <span className={`${base} bg-emerald-50 text-emerald-900 border-emerald-300`}>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>Confirmada</span>
        </span>
      );
    case 'aguardando_confirmacao':
      return (
        <span className={`${base} bg-amber-50 text-amber-950 border-amber-400`}>
          <HelpCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <span>Aguardando confirmação</span>
        </span>
      );
    case 'prevista':
      return (
        <span className={`${base} bg-[#E9EFF7] text-[#1B3B6F] border-[#C6D5EB]`}>
          <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#1B3B6F]" aria-hidden="true" />
          <span>Prevista</span>
        </span>
      );
    case 'cancelada':
      return (
        <span className={`${base} bg-rose-50 text-rose-900 border-rose-300`}>
          <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />
          <span>Cancelada</span>
        </span>
      );
    case 'encerrada':
      return (
        <span className={`${base} bg-stone-100 text-stone-700 border-stone-300`}>
          <Clock className="h-3.5 w-3.5 shrink-0 text-stone-500" aria-hidden="true" />
          <span>
            {occurrence.requiresConfirmation && !occurrence.wasConfirmedBeforeEnding
              ? 'Encerrada (não confirmada)'
              : 'Encerrada'}
          </span>
        </span>
      );
  }
}
