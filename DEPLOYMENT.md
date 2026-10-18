# Publicação e atualizações do Painel ADO

A versão 2.2 adiciona login e controle de acesso. Consulte [ACCESS-V22.md](ACCESS-V22.md)
para estado da entrega, ativação coordenada, contas e limites dos testes.

## Fonte da interface

Edite `painel_ado.html`, `ado-access.js`, `ado-access.css`,
`ado-indicators.js` e `ado-indicators.css`. O `index.html`
da raiz redireciona ao painel oficial. Não edite a pasta gerada `public/`.
Execute `node scripts/build-web.js`: ele verifica a sintaxe e publica somente
14 arquivos permitidos. A saída recebe o mesmo HTML em index.html e painel_ado.html.

## Vercel

Framework Other; Build `node scripts/build-web.js`; Install `node --version`;
Output Directory `public`; Node 24.x. O site usa Supabase diretamente, com
conexão pública nativa em ado-config.js. Não colocar service_role/secret na página
ou na Vercel estática. As funções administrativas ficam no Supabase.

## Windows

Gere o aplicativo com `npm run build:portable`. Se uma pasta de empacotamento
estiver em uso por outro aplicativo, feche-o ou escolha outra saída de build.
O EXE e o site usam a mesma base Supabase, mas possuem sessões e dados de navegador
separados. Atualizar a web não atualiza o EXE já distribuído.

Nos EXEs 2.2.4 e 2.2.5, **Imprimir / PDF** abre primeiro uma janela de pré-visualização
do próprio aplicativo, onde é possível conferir as páginas e imprimir ou salvar. O botão
**Salvar PDF** do Diário de Obra continua solicitando o destino do arquivo.
No site, **Imprimir / PDF** usa a prévia de impressão do navegador.
O Diário de Obra também inclui suas fotos no relatório; o Plano Mestre imprime
somente demandas ou Gantt conforme o botão escolhido.

## Atualizações

Use uma branch e um pedido de revisão para cada atualização. Valide o build e uma
prévia do commit exato; teste gravação com um Supabase de teste separado. Confira
as funcionalidades afetadas, permissões e uso no celular antes de promover.
Guarde backup antes de mudanças no banco e distribua EXEs compatíveis.

A ativação 2.2 bloqueia versões antigas sem login. Ela precisa ser combinada com a
publicação do site e distribuição do EXE. Não fazer rollback só da página mantendo
um banco incompatível, nem reabrir acesso anônimo para contornar uma falha.

Os scripts antigos validar/smoke/estabilizar/funcional foram removidos porque
referenciavam arquivos ausentes. Os testes atuais estão em `tests/access-v22`.

## Organização da pasta

Mantenha os arquivos de código rastreados pelo Git, `.env` apenas no computador,
`node_modules/` para execução local e `release/` para os pacotes Windows.
`public/` e `.build-cache/` são saídas geradas e ignoradas pelo Git. Backups,
lançadores antigos e versões anteriores do EXE devem ficar fora do projeto.
Não remova perfis de versões anteriores enquanto algum aplicativo ainda os usar.
