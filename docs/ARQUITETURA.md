# Arquitetura — Catedral Nossa Senhora de Fátima (MVP)

## Separação de camadas

O projeto foi organizado para manter **interface**, **regras de negócio** e **persistência** completamente desacoplados:

```text
src/
├── domain/
│   ├── models.ts          # Contratos e entidades tipadas (TypeScript estrito)
│   ├── dateUtils.ts       # Manipulação de datas no fuso America/Bahia (UTC-3)
│   ├── rules.ts           # Fonte única de verdade das regras de negócio e automações
│   └── seed.ts            # Base demonstrativa gerada relativamente à data atual
├── services/
│   ├── storageRepository.ts  # Única camada que acessa LocalStorage + BroadcastChannel
│   ├── mockAuthProvider.ts   # Implementação demonstrativa do contrato Passkey/WebAuthn
│   ├── mockApi.ts            # Servidor assíncrono simulado (validação, RBAC, auditoria)
│   └── CathedralContext.tsx  # Estado reativo de sessão, conectividade e sincronização
├── components/            # Layouts (público/admin), selos acessíveis e avisos de feedback
├── pages/
│   ├── public/            # Início, Calendário, Avisos, Contato
│   └── admin/             # Login, Início, Funcionamento, Confissões, Avisos, Horários, Calendário, Histórico, Configurações
└── demo/
    └── DemoToolbar.tsx    # Ferramentas isoladas do MVP (fácil remoção em produção)
```

## Decisões arquiteturais principais

1. **Nenhum componente visual acessa `localStorage` diretamente.** Toda leitura e escrita passa pelo `MockApiService`, que delega ao `StorageRepository`.
2. **Fonte única de verdade em `src/domain/rules.ts`:**
   - Cálculo de funcionamento distingue estritamente **confirmação humana** (`aberta_confirmada`, `fechada_confirmada`, `fechada_excepcionalmente`) de **previsão automática** (`abertura_prevista`, `fechamento_previsto`, `horario_nao_confirmado`).
   - Encerramento automático por horário (`encerrada`) nunca converte uma confissão não confirmada em confirmada.
   - Alteração de evento recorrente "para os próximos dias" encerra a regra antiga no dia anterior (`effectiveUntil`) e cria uma regra sucessora a partir da data editada, preservando integralmente o histórico passado.
3. **Sincronização entre abas:** o `BrowserStorageRepository` combina `BroadcastChannel` e o evento nativo `storage`, garantindo que alterações administrativas reflitam imediatamente em outras abas abertas no mesmo navegador.
4. **Acessibilidade (WCAG 2.2 AA):**
   - Tipografia administrativa com base >= 18px (`.admin-surface`).
   - Áreas de toque >= 48x48px.
   - Nenhum estado depende apenas de cor (sempre ícone + texto + contraste).
   - Respeito a `prefers-reduced-motion`.
   - Bloqueio de publicações administrativas quando offline para evitar falsa sensação de sincronização.
5. **Isolamento do Modo Demonstração:** `src/demo/DemoToolbar.tsx` está isolado e pode ser removido em uma única linha em `src/App.tsx` na passagem para produção.
