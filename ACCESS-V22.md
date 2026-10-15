# ADO 2.2 — login e administração

## Estado da entrega

Código e EXE preparados e verificados localmente. O endpoint `ado-access` versão 1
foi publicado no Supabase; ele recusa chamadas sem sessão e permanece bloqueado
enquanto o marcador da migração não existir. A migração de acesso **ainda não foi
aplicada** e o site de produção continua na versão anterior.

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
Ao abrir ou recarregar, o painel exige login novamente; sessões antigas salvas não são reutilizadas. A seleção atualiza somente as caixas e o contador, preservando a tabela e a rolagem. Erros HTTP do endpoint exibem a mensagem retornada. O login exige security_version 2 para impedir entrada com configuração incompleta. A migração permanece pendente por escolha do responsável.
