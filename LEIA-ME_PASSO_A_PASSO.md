# ADCO – Análise de Desempenho de Condutores e Operadores (Fagundes)

App novo, separado do Avaliação de Cabinado. Gera o APK Android e a versão web/iPhone a partir do mesmo `www/index.html`.

## Teste rápido (antes do Supabase)
Com `SB_URL` vazio no topo do `www/index.html`, o app abre em **modo local**: sem login, os dados ficam só no aparelho e você é administrador. Dá para publicar no GitHub Pages e testar tudo (formulário, PDF, Excel, gráficos) antes de criar o banco.

## 1. Repositório no GitHub
1. Crie um repositório novo (ex.: `adco`).
2. Pelo site do GitHub (**Add file > Upload files**), envie o conteúdo do zip mantendo as pastas:
   `www/`, `android-icons/`, `supabase/`, `.github/workflows/`, `package.json`, `capacitor.config.json`, `.gitignore`.
   A pasta `.github` começa com ponto: se o upload ignorar, crie os arquivos à mão em **Add file > Create new file** com o nome `.github/workflows/pages.yml` (e `build-apk.yml`) e cole o conteúdo.
3. **Settings > Pages > Source: GitHub Actions**.
4. Aba **Actions**: "Publicar versao web" gera o site (`https://SEU-USUARIO.github.io/adco/`) e "Gerar APK" gera o artifact `adco-apk`.

## 2. Supabase (login e dados na nuvem)
1. Crie um projeto novo no Supabase (região São Paulo).
2. **SQL Editor**: cole e rode `supabase/01_criar_banco.sql`.
3. **Authentication > Users > Add user**: e-mail `SEUNOME@adco.app`, senha, marque *Auto Confirm User*.
4. **SQL Editor**: rode `supabase/02_tornar_administrador.sql` (troque SEUNOME).
5. **Edge Functions > Deploy a new function > Via Editor**: nome `gerenciar-obras`, cole `supabase/gerenciar-obras/index.ts`, desligue **Verify JWT** e clique em Deploy.
6. **Project Settings > API**: copie a *Project URL* e a chave *anon/publishable*. Cole em `SB_URL` e `SB_KEY` no topo do `www/index.html` e suba o arquivo de novo.
7. Entre no app com `SEUNOME` e a senha. Em **Editar formulário > Logins das unidades** crie um login para cada unidade.

## Instalar
- **Android:** baixe o artifact `adco-apk` em Actions, descompacte e instale o `ADCO-Fagundes.apk`.
- **iPhone:** abra o site no Safari > Compartilhar > Adicionar à Tela de Início. Abra uma vez com internet (e logado) para funcionar offline depois.
