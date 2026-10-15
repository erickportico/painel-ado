# Testes isolados de acesso ADO 2.2

Com Node 24.x, instale as dependências deste diretório com npm ci --prefix tests/access-v22.
Execute os scripts policy, edge, ui e desktop com npm --prefix tests/access-v22 run NOME.
O roteiro ui usa Edge instalado no caminho padrão do Windows. ADO_TEST_EDGE permite
outro executável; ADO_TEST_SOURCE altera a raiz do projeto. O roteiro desktop requer
o build em release/v2.2.0/win-unpacked/Painel ADO.exe e uma porta de teste 48645 livre.

PostgreSQL usa PGlite em memória. A interface usa contas/dados fictícios e bloqueia
redes externas. O endpoint é executado com Auth/RPC simulados. O desktop usa perfil
separado em tmp e não efetua login real. outputs e tmp nunca devem ir ao Git.

ADO_TEST_PLAYWRIGHT e ADO_TEST_PGLITE permitem usar instalações locais já disponíveis.
Testes não aplicam migrações, não redefinem senhas e não criam usuários em produção.
Consulte ACCESS-V22.md para os limites e a ativação coordenada.
