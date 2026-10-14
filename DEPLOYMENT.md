# Publicação e atualizações do Painel ADO

## Uma fonte para navegador e Windows

`painel_ado.html` é a interface oficial. `node scripts/build-web.js` verifica a
sintaxe dos scripts e copia somente HTML, imagens, biblioteca local e licença
para `public/`. A página inicial recebe o mesmo conteúdo do painel, evitando
publicar o `index.html` antigo por engano. Não edite `public/`: é saída gerada.

O EXE continua usando o HTML oficial e o servidor local. Para atualizar o EXE,
gere uma nova versão com `npm run build:portable`; publicar na Vercel não muda
automaticamente um EXE já distribuído.

## Vercel

Framework: Other. Build: `node scripts/build-web.js`. Install: `node --version`.
Output Directory: `public`. Não executar o servidor desktop na Vercel.
O build web não precisa instalar Electron nem dependências npm: a biblioteca
do navegador já está em `vendor/`. Atualizações da biblioteca devem ser
deliberadas, acompanhadas da licença e de testes.

Não configurar chaves administrativas do Supabase nesta publicação. A interface
atual usa conexão direta com Supabase configurada no navegador. Apenas chaves
publishable/anon são apropriadas para o navegador, com RLS adequada. Nunca usar
service_role ou secret. Sem configuração, os registros ficam no navegador e
devem ser exportados como backup. Um novo domínio tem armazenamento separado:
não migra dados locais do EXE nem de outros endereços automaticamente.

## Prévia e liberação

1. Criar branch por atualização; abrir pedido de revisão contra `main`.
2. Gerar prévia Vercel do commit exato, sem promover para produção.
3. Para testes de sincronização, usar projeto Supabase de teste separado.
4. Verificar obras, produção, diário, fotos, pagamentos, medição, relatórios,
   Plano Mestre, exportação, impressão e uso no celular.
5. Revisar o pedido; só então liberar a atualização de produção.
6. Se houver falha, restaurar a versão web anterior. Isso não restaura o banco.

Antes de atualizar o banco, fazer backup e implementar alterações compatíveis
com o site e o EXE ainda em uso. Evitar renomear ou excluir campos/tabelas em
uso. Uma migração não é executada por este build.

## Limites desta primeira prévia

Esta publicação entrega a interface, sem o backend local `/api/*` ou `/ws`,
que o HTML atual não utiliza. O login de usuários e a autorização por obra
ainda não estão implementados. Não tratar a prévia como um portal de produção
pronto para compartilhar dados reais. Proteção da prévia na Vercel controla
quem abre a página; não substitui autenticação e permissões do banco.

Os scripts antigos `validar`, `smoke`, `estabilizar` e `funcional` no package.json
referenciam arquivos ausentes. O novo build verifica o pacote web, mas não
substitui testes funcionais dos módulos e testes de acesso com múltiplos usuários.
