# 03: Login com Google e Passkey (WebAuthn)

**What to build:** O usuário entra com a conta Google ou com Passkey (WebAuthn biométrico) em vez de esperar código por e-mail. O e-mail verificado pelo Google conta como confirmação, uma conta já existente com o mesmo e-mail é vinculada em vez de duplicada, o primeiro acesso com Google reutiliza o onboarding de confirmação de perfil, escolha de papel e posições, e usuários autenticados podem ativar e gerenciar Passkeys no Perfil.

**Blocked by:** 01 (Esqueleto andante), 02 (Cadastro, papel e posições)

**Status:** ready-for-agent

- [ ] Entrar e se cadastrar com Google, resultando na mesma sessão do login por e-mail
- [ ] Primeiro acesso com Google (`?onboarding=google`) confirma nome/telefone (pula código de 6 dígitos) e segue para a escolha de papel, unidade e posições
- [ ] E-mail já cadastrado é vinculado automaticamente à conta existente, sem criar duplicata e entrando direto na Home (`/`)
- [ ] Cancelamento ou falha no provedor (`?login=erro&motivo=...`) volta ao login com alerta acessível (`role="alert"`) sem criar sessão
- [ ] Entrar com Passkey (WebAuthn) na tela de entrada (`welcome`), resultando na mesma sessão
- [ ] Ativar, listar e remover Passkeys no Perfil (`"Acesso rápido (Passkey)"` / `"Ativar Passkey neste aparelho"`)
- [ ] Testes cobrindo vínculo de conta, primeiro acesso com Google e fluxo de Passkey
