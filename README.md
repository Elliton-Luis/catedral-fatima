# Catedral Nossa Senhora de Fátima — Central de Informações (MVP v0.1)

Central digital de informações para a **Catedral Nossa Senhora de Fátima** (Paulo Afonso — BA), construída como demonstração funcional de alta fidelidade, responsiva, *Mobile First* e instalável como PWA.

> **Princípio fundamental:** automatizar a normalidade e solicitar intervenção humana apenas nas exceções e confirmações.

## Funcionalidades principais

### Interface Pública (Fiéis)
- **Página Inicial prioritária:** avisos urgentes, situação atual da Catedral (distinguindo claramente previsão automática de confirmação humana), próxima Santa Missa, próxima confissão, próxima atividade, programação de hoje, atalho para o calendário, avisos recentes e contato.
- **Calendário Paroquial:** visualização mensal e em lista, navegação entre meses, retorno rápido para hoje, filtros por categoria e indicadores combinando ícone + texto + cor.
- **Mural de Avisos:** destaque automático para avisos importantes, expiração automática, compartilhamento no WhatsApp e cópia de link.
- **PWA e Offline:** manifesto, ícones próprios, cache de recursos estáticos e alerta claro quando o usuário estiver sem internet.

### Interface Administrativa ("Controle Remoto" da Catedral)
- Projetada para máxima simplicidade e acessibilidade (texto >= 18px, botões >= 48x48px, alto contraste, linguagem cotidiana sem termos técnicos).
- **Pendências no topo:** confirmações de confissão aparecem automaticamente na véspera e no dia, com lembretes simulados (9h na véspera e 8h no dia).
- **A Catedral está aberta?:** 3 ações diretas (Aberta, Fechada com opções rápidas de duração, Seguir horário habitual).
- **Confirmação de confissões:** 3 botões grandes ("Sim, haverá", "Não haverá", "Ainda não sabemos"), seleção visual de sacerdotes, alteração excepcional de horário e resumo antes de publicar.
- **Programação recorrente e Sacerdotes:** cadastro único de horários habituais; ao alterar uma ocorrência, o sistema pergunta se vale somente para aquele dia ou também para os próximos (preservando histórico anterior).
- **Publicação de avisos:** formulário curto com prévia em tempo real.
- **Histórico e recuperação:** registro de alterações com botão **Desfazer** e restauração de versões anteriores de avisos (exclusivo do Administrador responsável).

### Modo Demonstração (isolado do produto final)
Disponível no botão discreto **Modo Demo** no canto inferior direito (`src/demo/DemoToolbar.tsx`):
- Entrar como Secretaria ou como Administrador responsável.
- Retornar à visão dos fiéis.
- Avançar o relógio demonstrativo (+1 dia ou +4 horas) para testar expirações e lembretes.
- Simular falha de comunicação.
- Restaurar todos os dados iniciais.

---

## Como executar localmente

**Pré-requisitos:** Node.js 20+ e npm.

```bash
npm install
npm run dev
```

Acesse `http://localhost:5173`.

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run typecheck` | Verifica tipagem TypeScript estrita |
| `npm run test` | Executa testes unitários e de regras de negócio (Vitest) |
| `npm run build` | Gera o build de produção em `dist/` |
| `npm run preview` | Visualiza o build de produção localmente |
| `npm run test:e2e` | Executa testes ponta a ponta dos fluxos críticos (Playwright) |

## Deploy na Vercel

O projeto já inclui [`vercel.json`](./vercel.json) configurado para rotas SPA e cabeçalhos de PWA.

1. Suba o repositório para o GitHub/GitLab/Bitbucket.
2. Importe o projeto na Vercel (Framework Preset: **Vite**).
3. Comando de build: `npm run build` · Diretório de saída: `dist`.
4. Publique — nenhuma variável de ambiente ou banco externo é necessário no MVP.

## Documentação complementar

- [Arquitetura do MVP](./docs/ARQUITETURA.md)
- [Guia de Migração do MockApi para Backend Real](./docs/MIGRACAO_BACKEND.md)
- [Roteiro de Apresentação à Administração da Catedral](./docs/ROTEIRO_APRESENTACAO.md)
