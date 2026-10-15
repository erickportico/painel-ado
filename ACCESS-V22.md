# ADO 2.2 — login e administração

## Estado da entrega

Controle de acesso ativado em 15/10/2026, após autorização explícita do responsável.
Migração `ado_access_v221_activation` aplicada ao Supabase. Endpoint `ado-access`
versão 1 publicado e site de produção em 2.2.1: https://painel-ado.vercel.app.
Commit publicado: `94ec9c6bfd9877c0d71dd88c70bce9fd03d8fa0a`.
Usar o EXE `release/v2.2.1/Painel-ADO-2.2.1-portable.exe`; versões sem login
não têm mais acesso aos registros protegidos. Nenhuma senha foi criada ou alterada.

## Entrada no painel

O primeiro administrador é `ericksantos@porticoesquadrias.com.br`. A senha é a
senha já cadastrada para essa conta no Supabase Auth. Esta versão não cria senha
padrão, não consulta senhas e não modifica senhas existentes. Caso seja necessário,
o responsável deve usar o fluxo de redefinição do Supabase Auth; nunca enviar a
senha pelo chat, Git ou arquivos de configuração.

Na primeira ativação, somente Erick será administrador. As demais contas ficam
como visitantes, sem abas liberadas, até a revisão em Configurações → Administrador
→ Permissões. A migração registra os perfis/permissões anteriores no histórico
administrativo e não altera senhas. Reaplicar a migração não desfaz revisões futuras.

## Funcionamento

- Visitante visualiza apenas as abas liberadas e não edita nem exclui.
- Usuário lê/edita nas abas liberadas; para excluir confirma a senha da própria conta.
- Administrador acessa tudo após entrar, sem confirmar senha em cada exclusão.
- Configurações pede senha aos usuários comuns; o acesso administrativo é exclusivo
  de administradores. Modais centralizados, navegação por teclado e fechamento por Esc.
- Marcação junto de Excluir permite selecionar registros visíveis e excluir em lote
  de uma tabela, com limite de 500 registros. A operação é transacional no banco.
- Project URL e chave publishable ficam nativos, bloqueados para edição. A chave
  pública identifica o projeto; a proteção efetiva está no Auth e nas políticas RLS.
- O cadastro pelo Auth sempre nasce visitante e inativo, ignorando perfis enviados
  em metadados. O administrador libera o perfil por operação autorizada no banco.
- As APIs administrativas antigas do servidor local ficam desabilitadas. O navegador
  e o EXE usam os mesmos controles do Supabase. O EXE não precisa de chave administrativa.

As permissões são por módulo, não por obra: uma aba liberada pode acessar as obras
da equipe que aquele módulo utiliza. Filtros da interface não são isolamento por obra.
O histórico desta entrega registra exclusões e mudanças administrativas; não é um
registro completo de cada edição dos módulos antigos.

## Ativação coordenada

1. Guardar backup do banco e inventário das políticas/perfis atuais em local privado.
   Confirmar acesso à conta administradora. Não alterar senhas nem copiar dados ao Git.
2. Conferir o commit e a prévia web 2.2. Distribuir o EXE 2.2 e combinar o fechamento
   dos EXEs antigos. A publicação web não atualiza automaticamente os aplicativos.
3. Conferir `supabase/functions/ado-access/index.ts`. A função valida o usuário com
   `auth.getUser(token)` e revalida permissões no banco. `verify_jwt=false` é intencional
   porque a validação Auth ocorre dentro da função; não é um endpoint anônimo.
4. Aplicar `supabase/access-v22/access-policy.sql` ao projeto correspondente ao
   `ado-config.js` e publicar/promover o mesmo commit web 2.2 na janela combinada.
5. Conferir no banco: somente Erick administrador; demais visitantes sem abas;
   nenhum acesso anônimo aos registros; cliente não altera perfis nem exclui direto.
6. Entrar manualmente com a conta real, conferir obras e módulos, liberar as abas
   das pessoas revisadas e testar operações controladas no ambiente apropriado.

**A ativação bloqueia versões antigas sem login.** O painel 2.1 não deve continuar
em uso depois dela. Não executar somente a migração e deixar o site/EXE antigos.
Restaurar apenas a página anterior não desfaz políticas do banco; em falha, manter
os dados protegidos e corrigir a versão 2.2. Não reabrir políticas anônimas como atalho.

## Verificação realizada

- 51 verificações da interface com Edge, contas/dados fictícios e rede interceptada.
- PostgreSQL isolado: acesso anônimo, visitantes, edição por abas, proteção dos
  perfis, exclusão com confirmação, último administrador, signup e reaplicação.
- 18 cenários isolados do endpoint, incluindo migração ausente, token inválido,
  senha da própria conta, corpo limitado e desfazer criação Auth em falha.
- EXE empacotado: login, imagem, SDK local, conexão nativa, bloqueio de APIs antigas
  e persistência após reiniciar, com perfil separado e sem credenciais reais.
- Endpoint publicado: ausência de token e token inválido retornam HTTP 401.
- Build web: 12 arquivos permitidos, sem servidor, dados ou chaves administrativas.

Estes testes não substituem a verificação com login real após a ativação. Os demais
módulos mantêm a implementação existente; não foi executada uma regressão completa
de todos os cálculos, relatórios, fotos e impressões.

## Correção 2.2.1
Ao abrir ou recarregar, o painel exige login novamente; sessões antigas salvas não são reutilizadas. A seleção atualiza somente as caixas e o contador, preservando a tabela e a rolagem. Erros HTTP do endpoint exibem a mensagem retornada. O login exige security_version 2 para impedir entrada com configuração incompleta. A migração foi ativada em 15/10/2026 por autorização posterior do responsável.


## Verificação da ativação em produção — 15/10/2026

- Marcador de ativação presente; somente Erick administrador; outras duas contas
  como visitantes sem abas, aguardando revisão. Inventário anterior salvo localmente.
- Quinze tabelas de negócio protegidas contra acesso anônimo.
- RPC de exclusão executável somente pelo serviço; trigger de cadastro não executável
  diretamente pelo cliente.
- Verificação transacional com papel autenticado: contexto do administrador com
  security_version 2 e dez obras visíveis; visitante sem abas vê zero obras/itens.
  As transações de diagnóstico foram desfeitas e não excluíram dados reais.
- Publicação Vercel READY; version.json e ado-access.js públicos retornam HTTP 200,
  com versão 2.2.1, seleção sem reconstruir tabela e exigência de security_version 2.
- Login com senha real e exclusão de registros reais não foram executados pelo agente.

Limites da revisão: os avisos do Security Advisor sobre funções SECURITY DEFINER
incluem consultas da autorização do próprio usuário; isso não equivale a falha de
controle. As funções legadas ado_eh_admin/ado_pode apenas retornam booleanos.
O bucket privado legado painel-arquivos possui políticas amplas por bucket e não
é utilizado pelo código atual pesquisado (painel_ado.html/ado-access.js). Suas
políticas não foram alteradas nesta ativação; anexos desse bucket exigem revisão
separada antes de reutilização. A proteção contra senhas vazadas continua desativada.
Referências: https://supabase.com/docs/guides/storage/security/access-control e
https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.