# Guia de Migração: MockApi → Backend Real

A interface pública e a interface administrativa conversam exclusivamente com os métodos assíncronos expostos por `src/services/mockApi.ts` e com os modelos de `src/domain/models.ts`.

Para substituir o servidor simulado por um backend real (ex.: Node/TypeScript + PostgreSQL, Supabase ou Firebase), siga os passos abaixo sem reescrever as telas:

## 1. Extrair a interface de cliente de API
Crie uma interface `CathedralApiClient` com os mesmos métodos públicos hoje presentes em `MockApiService`:
- Consultas públicas: `getPublicOverview`, `getCalendarMonth`, `getPublicAnnouncements`, `getSettings`.
- Autenticação: `getSession`, `loginWithPasskeyDemo` (substituído por WebAuthn), `reauthenticate`, `logout`.
- Gestão: `getAdminDashboard`, `updateOpeningStatus`, `confirmConfessionOccurrence`, `cancelOccurrence`, `updateOccurrence`, `publishAnnouncement`, `updateAnnouncement`, `restoreAnnouncementVersion`, `undoAuditLog`, etc.

Implemente `HttpApiService` chamando endpoints REST/RPC reais (com cookies `HttpOnly` ou tokens de sessão validados no servidor).

## 2. Reutilizar as regras de domínio no servidor
O arquivo `src/domain/rules.ts` e `src/domain/dateUtils.ts` não dependem do navegador nem do React. Eles podem ser compartilhados diretamente em um monorepo ou pacote compartilhado entre frontend e backend, mantendo uma única fonte de verdade para:
- Materialização de recorrências.
- Cálculo de situação de funcionamento.
- Expiração de avisos e fechamentos excepcionais.
- Identificação de pendências e geração de lembretes reais (cron/worker às 9h da véspera e 8h do dia).

## 3. Substituir a autenticação demonstrativa por Passkeys reais (WebAuthn)
O contrato `PasskeyAuthProviderContract` em `src/domain/models.ts` já define o fluxo em duas etapas (`beginAuthentication` → desafio do servidor → `completeAuthentication` → verificação criptográfica no servidor):
- Utilize `@simplewebauthn/browser` no cliente e `@simplewebauthn/server` no backend.
- Valide **todas** as permissões (`secretaria` vs `admin`), expiração de sessão e reautenticação exclusivamente no backend.

## 4. Tempo real entre dispositivos
Substitua o `BroadcastChannel` local de `storageRepository.ts` por Server-Sent Events (SSE), WebSockets ou revalidação automática (SWR / React Query) ao focar a janela.

## 5. Remover ferramentas de demonstração
- Remova `<DemoToolbar />` de `src/App.tsx` e exclua `src/demo/`.
- Remova o aviso de "Ambiente demonstrativo" de `PublicLayout.tsx` e `AdminLayout.tsx`.
- Cadastre os horários reais, sacerdotes reais e dados oficiais da Catedral Nossa Senhora de Fátima.
