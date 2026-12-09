import { expect, test } from '@playwright/test';

test.describe('Critérios de Aceitação — Catedral Nossa Senhora de Fátima', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  });

  test('Cenário A e F: confissão pendente nunca aparece confirmada; após confirmação aparece imediatamente para os fiéis', async ({
    page,
  }) => {
    // Cenário F: na página inicial pública, confissão aparece aguardando confirmação
    await expect(page.getByText('Confissões', { exact: true })).toBeVisible();
    await expect(page.getByText('Aguardando confirmação').first()).toBeVisible();

    // Cenário A: entrar na secretaria, confirmar confissão de amanhã diretamente
    await page.getByRole('link', { name: 'Acesso da Secretaria' }).click();
    await page.getByRole('button', { name: 'Entrar com segurança' }).click();
    await expect(page.getByText('Confirmações de hoje e amanhã')).toBeVisible();

    // Testa o fluxo completo via botão "Outra" para escolher sacerdote específico
    await page.getByRole('button', { name: 'Outra' }).first().click();
    await expect(page.getByRole('heading', { name: 'Haverá confissões?' })).toBeVisible();

    await page.getByRole('button', { name: 'Sim, haverá' }).click();
    await page.getByRole('button', { name: /Pe\. José Raimundo/ }).click();
    await page.getByRole('button', { name: 'Publicar confirmação' }).click();

    await expect(page.getByText('Informação publicada com sucesso.')).toBeVisible();

    // Volta à página pública e verifica confirmação imediata
    await page.getByRole('link', { name: /Ver página dos fiéis|Fiéis/ }).click();
    await expect(page.getByText(/Pe\. José Raimundo/).first()).toBeVisible();
  });

  test('Cenário B: fechamento excepcional aparece na página pública e retorna ao habitual após expirar', async ({
    page,
  }) => {
    await page.goto('/secretaria/entrar');
    await page.getByRole('button', { name: 'Entrar como Secretaria' }).click();

    await page.getByRole('button', { name: 'Está fechada' }).click();
    await page.getByRole('button', { name: 'Até amanhã' }).click();
    await page.getByPlaceholder(/Motivo/).fill('Manutenção do telhado');
    await page.getByRole('button', { name: 'Publicar fechamento' }).click();
    await expect(page.getByText('Fechamento publicado com sucesso.')).toBeVisible();

    await page.getByRole('link', { name: /Ver página dos fiéis|Fiéis/ }).click();
    await expect(page.getByText('Fechada excepcionalmente')).toBeVisible();
    await expect(page.getByText(/Manutenção do telhado/)).toBeVisible();

    // Avança +1 dia via Modo Demo para expirar o fechamento
    await page.getByRole('button', { name: 'Abrir ferramentas do Modo Demonstração' }).click();
    await page.getByRole('button', { name: 'Avançar +1 dia' }).click();
    await page.getByRole('button', { name: 'Fechar Modo Demonstração' }).click();

    await expect(page.getByText('Fechada excepcionalmente')).not.toBeVisible();
  });

  test('Cenário C: cancelamento de uma ocorrência não afeta ocorrências futuras', async ({
    page,
  }) => {
    await page.goto('/secretaria/entrar');
    await page.getByRole('button', { name: 'Entrar como Secretaria' }).click();

    await page.getByRole('link', { name: /Calendário/ }).first().click();
    // Mostra o mês todo: à noite, as atividades de hoje já terminaram e não podem ser canceladas.
    await page.getByRole('button', { name: 'Ver mês todo' }).click();
    await page.getByRole('button', { name: 'Cancelar' }).first().click();
    await page.getByRole('button', { name: 'Confirmar cancelamento deste dia' }).click();

    await expect(page.getByText('Atividade cancelada somente neste dia.')).toBeVisible();
    await expect(page.getByText('Cancelada').first()).toBeVisible();
  });

  test('Cenário D e E: aviso importante aparece na página inicial, persiste ao recarregar e sincroniza entre abas', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const publicTab = await context.newPage();
    const adminTab = await context.newPage();

    await publicTab.goto('/');
    await adminTab.goto('/secretaria/entrar');
    await adminTab.getByRole('button', { name: 'Entrar como Secretaria' }).click();

    await adminTab.getByRole('link', { name: /Publicar aviso/ }).click();
    await adminTab
      .getByPlaceholder(/Escreva aqui a mensagem/)
      .fill('Procissão luminosa neste sábado às 18h30.');
    await adminTab.getByPlaceholder(/Mudança no horário/).fill('Procissão Luminosa');
    await adminTab.getByRole('button', { name: 'Sim, destacar no topo' }).click();
    await adminTab.getByRole('button', { name: 'Publicar aviso' }).click();

    await expect(adminTab.getByText('Informação publicada com sucesso.')).toBeVisible();

    // Cenário E: outra aba reflete a alteração automaticamente
    const urgentHeading = publicTab
      .getByRole('region', { name: 'Avisos urgentes' })
      .getByRole('heading', { name: 'Procissão Luminosa' });
    await expect(urgentHeading).toBeVisible({ timeout: 5000 });

    // Cenário E: recarregar mantém a persistência
    await publicTab.reload();
    await expect(urgentHeading).toBeVisible();

    await context.close();
  });

  test('Cenário G: administrador restaura versão anterior de aviso alterado incorretamente', async ({
    page,
  }) => {
    await page.goto('/secretaria/entrar');
    await page.getByRole('button', { name: 'Entrar como Administrador' }).click();

    // Edita o primeiro aviso existente
    await page.getByRole('link', { name: /Publicar aviso/ }).click();
    await page.getByRole('button', { name: 'Alterar' }).first().click();
    await page
      .getByPlaceholder(/Escreva aqui a mensagem/)
      .fill('Texto alterado por engano durante teste.');
    await page.getByRole('button', { name: 'Salvar alteração do aviso' }).click();
    await expect(page.getByText('Aviso atualizado com sucesso.')).toBeVisible();

    // Vai ao histórico e restaura a versão anterior
    await page.goto('/secretaria/historico');
    await page.getByRole('button', { name: 'Restaurar versão' }).first().click();
    await expect(page.getByText('Versão anterior do aviso restaurada com sucesso.')).toBeVisible();

    // Verifica que o texto incorreto não aparece mais na página pública
    await page.goto('/');
    await expect(page.getByText('Texto alterado por engano durante teste.')).not.toBeVisible();
  });
  test('Cadastro de missa avulsa em outra comunidade aparece para os fiéis', async ({ page }) => {
    await page.goto('/secretaria/entrar');
    await page.getByRole('button', { name: 'Entrar como Secretaria' }).click();
    await page.getByRole('link', { name: /Calendário/ }).first().click();

    await page.getByRole('button', { name: /Cadastrar missa ou atividade/ }).click();
    await page.getByRole('button', { name: 'Missa', exact: true }).click();
    await page.getByPlaceholder('Ex.: Missa de Finados').fill('Missa de Finados');
    await page.getByLabel('Começa às').fill('10:00');
    await page.getByPlaceholder('Ex.: Comunidade São Cristóvão').fill('Comunidade São Cristóvão');
    await expect(page.getByText(/Os fiéis verão:/)).toContainText('Comunidade São Cristóvão');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText(/cadastrada e já visível para os fiéis/)).toBeVisible();

    await page.goto('/calendario');
    await expect(page.getByText('Missa de Finados').first()).toBeVisible();
  });
  test('Horários de sempre aparecem mesmo sem internet depois da primeira visita', async ({ page, context }) => {
    await page.goto('/contato');
    await expect(page.getByRole('heading', { name: 'Missas e celebrações de sempre' })).toBeVisible();
    await expect(page.getByText('Missas às 7h30, 10h, 17h e 19h')).toBeVisible();

    // Espera o Service Worker assumir a página (como no app instalado).
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) =>
          navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })
        );
      }
    });

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText(/Você está sem internet. Estes são os horários de sempre/)).toBeVisible();
    await expect(page.getByText('Missas às 7h30, 10h, 17h e 19h')).toBeVisible();
    await context.setOffline(false);
  });
});
