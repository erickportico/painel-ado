# Painel ADO
<!-- impeccable:product-schema: 1 -->

## Product
Painel de acompanhamento de obras com produção, instalação, medição, materiais,
custos, pagamentos, agenda, diário e Plano Mestre. Plataforma: web, também
distribuída como aplicativo Windows Electron com interface web.

## Audience and job
Equipe que acompanha obras e usuários convidados. O pedido atual adiciona
entrada por conta, administração de usuários e controle por abas ao painel em uso.

## Confirmed behavior
Visitante visualiza. Usuário lê e edita nas abas liberadas e confirma a própria
senha para excluir. Administrador acessa tudo depois do login. Configurações
pede senha aos usuários comuns. A conexão pública Supabase fica nativa e bloqueada.
Selecionar registros ao lado de Excluir permite excluir em lote. O Plano Mestre
ocupa a antiga posição de Configurações no menu lateral. Modais centralizados.

## Stack
HTML/CSS/JavaScript existentes, SDK Supabase local, Supabase Auth e políticas de
banco. Vercel publica a interface; Electron continua usando servidor loopback.
Não há autorização para aplicar mudanças isoladas que interrompam a versão atual.

## Assets and evidence
Logo e paleta existentes. Login recebe a fotografia fornecida de edifício em
obra ao pôr do sol. As referências de login/administração indicam composição e
funções; o usuário confirmou manter a identidade atual do ADO.

## Product principles
Preservar os módulos já usados; fazer permissões valerem no banco; explicar
erros sem expor credenciais; coordenar site e EXE durante a ativação.

## Activation decision
Somente ericksantos@porticoesquadrias.com.br será administrador na primeira ativação.
As demais contas ficam visitantes sem abas até revisão. Senhas existentes preservadas.
