# Testes isolados de acesso ADO 2.2

Com Node 24.x, instale as dependências deste diretório com npm ci --prefix tests/access-v22.
Execute os scripts policy, edge, ui, print e desktop com npm --prefix tests/access-v22 run NOME.
O roteiro ui usa Edge instalado no caminho padrão do Windows. ADO_TEST_EDGE permite
outro executável; ADO_TEST_SOURCE altera a raiz do projeto. O roteiro desktop requer
o build em release/v2.2.1/win-unpacked/Painel ADO.exe e uma porta de teste 48645 livre.

PostgreSQL usa PGlite em memória. A interface usa contas/dados fictícios e bloqueia
redes externas. O endpoint é executado com Auth/RPC simulados. O desktop usa perfil
separado em tmp e não efetua login real. O roteiro print usa o Electron de desenvolvimento,
gera PDFs de boletim e Diário de Obra com dados fictícios e verifica a exportação nativa.
O roteiro ui também gera PDFs da Produção e da Medição com dados fictícios. outputs e tmp
nunca devem ir ao Git.
Defina ADO_TEST_PACKAGED_EXE com o caminho do executável extraído quando quiser repetir
o roteiro print no aplicativo empacotado, sem conectar ao Supabase real.

ADO_TEST_PLAYWRIGHT e ADO_TEST_PGLITE permitem usar instalações locais já disponíveis.
Testes não aplicam migrações, não redefinem senhas e não criam usuários em produção.
Consulte ACCESS-V22.md para os limites e a ativação coordenada.
