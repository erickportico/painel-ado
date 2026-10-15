---
{
  "name": "Painel ADO — Plano Mestre e acesso 2.2",
  "description": "Sistema visual existente do Plano Mestre, estendido pelo login e pela administração de acesso do ADO 2.2.",
  "colors": {
    "p-bg": "#14171c",
    "p-s1": "#1a1e25",
    "p-s2": "#20252d",
    "p-ln": "#2a303a",
    "p-tx": "#e8ebf0",
    "p-mu": "#9aa4b2",
    "p-ac": "#4d9bff",
    "drawer-bg": "#101318",
    "header-bg": "#171b21",
    "drawer-active": "#176fe5",
    "ado-blue": "#087cff",
    "tab-bg": "#1e232b",
    "tab-border": "#2b323d",
    "tab-text": "#cbd8e3",
    "button-new": "#059669",
    "button-secondary": "#1e2b44",
    "field-bg": "rgba(4,25,43,.90)",
    "field-border": "rgba(78,137,177,.42)",
    "control-text": "#eef6fc",
    "white": "#fff",
    "focus": "#6aa7ff",
    "segment-bg": "#12151a",
    "segment-selected": "#2f3743",
    "button-pressed": "#2c3440",
    "row-group": "#1d222a",
    "row-hover": "#232a33",
    "strong-divider": "#353d49",
    "progress-track": "#2a313b",
    "detail-text": "#c5ccd6",
    "plan": "#5aa9ff",
    "run": "#f5a524",
    "done": "#34c47c",
    "late": "#f0616d",
    "ms": "#b377ff",
    "group-marker": "#8b97a8",
    "subphase-marker": "#64748b",
    "today": "#ff8a3d",
    "today-text": "#1c1204",
    "dependency": "#7f8a9a",
    "bar-base": "#1f242c",
    "auth-navy": "#061b2d",
    "auth-input-bg": "#0b263d",
    "auth-input-border": "#3d607b",
    "auth-muted": "#b7cddd",
    "auth-label": "#d9e9f4",
    "auth-placeholder": "#a9c0d1",
    "auth-focus": "#84b9ff",
    "auth-error": "#ffc1b4",
    "auth-hover": "#066ce0",
    "auth-footer": "#aec6d7",
    "admin-tab-bg": "#142c43",
    "admin-tab-border": "#3a5974",
    "admin-tab-text": "#dfedf7",
    "admin-divider": "#34516b",
    "admin-role-bg": "#183650",
    "admin-role-text": "#dcecf7",
    "admin-permission-border": "#41627d",
    "admin-permission-text": "#e1edf6",
    "access-modal-bg": "#0a1a2c",
    "access-modal-backdrop": "rgba(2,6,23,.78)",
    "bulk-bg": "#092338",
    "button-danger": "#b91c1c"
  },
  "typography": {
    "title": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "17px",
      "fontWeight": 700,
      "lineHeight": 1.15
    },
    "body": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "14px",
      "lineHeight": 1.4
    },
    "activity": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "13px"
    },
    "control": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "12.5px",
      "fontWeight": 600
    },
    "field": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "12.5px",
      "fontWeight": 400
    },
    "stat": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "18px",
      "fontWeight": 700
    },
    "label": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "10.5px",
      "fontWeight": 700,
      "letterSpacing": ".05em"
    },
    "gantt-label": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "11.5px",
      "fontWeight": 600,
      "lineHeight": "20px"
    },
    "auth-headline": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "32px",
      "fontWeight": 700,
      "lineHeight": 1.15,
      "letterSpacing": "-.025em"
    },
    "auth-body": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "14px",
      "fontWeight": 400,
      "lineHeight": 1.6
    },
    "auth-field": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "15px",
      "fontWeight": 400,
      "lineHeight": 1.4
    },
    "auth-label": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "13px",
      "fontWeight": 400,
      "lineHeight": 1.4
    },
    "auth-action": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "15px",
      "fontWeight": 700,
      "lineHeight": 1.4
    },
    "auth-caption": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "27px",
      "fontWeight": 650,
      "lineHeight": 1.3
    },
    "admin-role": {
      "fontFamily": "\"Segoe UI\", Arial, sans-serif",
      "fontSize": "12px",
      "fontWeight": 400,
      "lineHeight": 1.4
    }
  },
  "rounded": {
    "marker": "2px",
    "group-bar": "3px",
    "focus-name": "4px",
    "today": "5px",
    "chip-bar": "6px",
    "segment-button": "7px",
    "control": "8px",
    "segment": "9px",
    "toolbar": "10px",
    "drawer-button": "11px",
    "schedule": "12px",
    "empty": "16px",
    "access-modal": "14px"
  },
  "spacing": {
    "inset": "2px",
    "tight": "6px",
    "control-gap": "8px",
    "module-gap": "10px",
    "group-gap": "14px",
    "tree-indent": "16px",
    "view-inline": "18px",
    "access-row-gap": "16px",
    "access-modal-padding": "18px",
    "access-viewport-inset": "24px"
  },
  "components": {
    "button-new": {
      "backgroundColor": "{colors.button-new}",
      "textColor": "{colors.control-text}",
      "typography": "{typography.control}",
      "rounded": "{rounded.control}",
      "padding": "0 12px",
      "height": "32px"
    },
    "button-secondary": {
      "backgroundColor": "{colors.button-secondary}",
      "textColor": "{colors.control-text}",
      "typography": "{typography.control}",
      "rounded": "{rounded.control}",
      "padding": "0 12px",
      "height": "32px"
    },
    "input-search": {
      "backgroundColor": "{colors.field-bg}",
      "textColor": "{colors.control-text}",
      "typography": "{typography.field}",
      "rounded": "{rounded.control}",
      "padding": "0 10px",
      "height": "32px",
      "width": "250px"
    },
    "segment-button": {
      "backgroundColor": "transparent",
      "textColor": "{colors.p-mu}",
      "typography": "{typography.control}",
      "rounded": "{rounded.segment-button}",
      "padding": "0 12px",
      "height": "26px"
    },
    "segment-button-selected": {
      "backgroundColor": "{colors.segment-selected}",
      "textColor": "{colors.white}",
      "typography": "{typography.control}",
      "rounded": "{rounded.segment-button}",
      "padding": "0 12px",
      "height": "26px"
    },
    "module-tab": {
      "backgroundColor": "{colors.tab-bg}",
      "textColor": "{colors.tab-text}",
      "typography": "{typography.control}",
      "rounded": "{rounded.segment-button}",
      "padding": "5px 10px"
    },
    "module-tab-active": {
      "backgroundColor": "{colors.ado-blue}",
      "textColor": "{colors.white}",
      "typography": "{typography.control}",
      "rounded": "{rounded.segment-button}",
      "padding": "5px 10px"
    },
    "status-planned": {
      "backgroundColor": "color-mix(in srgb,#5aa9ff 18%,transparent)",
      "textColor": "{colors.plan}",
      "rounded": "{rounded.chip-bar}",
      "padding": "2px 7px"
    },
    "toolbar": {
      "backgroundColor": "{colors.p-s1}",
      "textColor": "{colors.p-tx}",
      "rounded": "{rounded.toolbar}",
      "padding": "8px 10px"
    },
    "schedule": {
      "backgroundColor": "{colors.p-s1}",
      "textColor": "{colors.p-tx}",
      "rounded": "{rounded.schedule}"
    },
    "gantt-task": {
      "backgroundColor": "color-mix(in srgb,#5aa9ff 28%,#1f242c)",
      "textColor": "{colors.white}",
      "typography": "{typography.gantt-label}",
      "rounded": "{rounded.chip-bar}",
      "height": "22px"
    },
    "login-primary": {
      "backgroundColor": "{colors.ado-blue}",
      "textColor": "{colors.white}",
      "typography": "{typography.auth-action}",
      "rounded": "{rounded.control}",
      "height": "48px",
      "width": "100%",
      "padding": "8px 10px"
    },
    "login-primary-hover": {
      "backgroundColor": "{colors.auth-hover}",
      "textColor": "{colors.white}",
      "typography": "{typography.auth-action}",
      "rounded": "{rounded.control}",
      "height": "48px",
      "width": "100%",
      "padding": "8px 10px"
    },
    "login-field": {
      "backgroundColor": "{colors.auth-input-bg}",
      "textColor": "{colors.control-text}",
      "typography": "{typography.auth-field}",
      "rounded": "{rounded.control}",
      "padding": "0 14px",
      "height": "48px",
      "width": "100%"
    },
    "admin-tab": {
      "backgroundColor": "{colors.admin-tab-bg}",
      "textColor": "{colors.admin-tab-text}",
      "rounded": "{rounded.control}",
      "padding": "9px 13px"
    },
    "admin-tab-active": {
      "backgroundColor": "{colors.ado-blue}",
      "textColor": "{colors.white}",
      "rounded": "{rounded.control}",
      "padding": "9px 13px"
    },
    "admin-role": {
      "backgroundColor": "{colors.admin-role-bg}",
      "textColor": "{colors.admin-role-text}",
      "typography": "{typography.admin-role}",
      "rounded": "{rounded.chip-bar}",
      "padding": "4px 8px"
    },
    "access-modal": {
      "backgroundColor": "{colors.access-modal-bg}",
      "textColor": "{colors.control-text}",
      "rounded": "{rounded.access-modal}",
      "padding": "18px",
      "width": "min(880px,100%)"
    },
    "bulk-toolbar": {
      "backgroundColor": "{colors.bulk-bg}",
      "textColor": "{colors.auth-label}",
      "rounded": "{rounded.control}",
      "padding": "12px 16px"
    }
  }
}
---

# Design System: Painel ADO — Plano Mestre e acesso 2.2

## Overview

**Creative North Star: "Tabela de tarefas e Gantt escuros da referência do usuário"**

O registro original do Plano Mestre descreve esse módulo do aplicativo de acompanhamento de obras ADO. A direção factual fornecida pelo usuário foi uma referência escura de tarefas e Gantt; a implementação integra a tabela de atividades e o cronograma em uma superfície grafite, preservando o logo ADO e as funcionalidades existentes. Não é uma nova identidade para o aplicativo inteiro.

O escopo começa quando o Plano Mestre está ativo: o fundo fotográfico e suas sobreposições são removidos dessa vista, o cabeçalho fica compacto e a tabela compartilha linhas e rolagem com o Gantt. Os outros módulos continuam com sua aparência anterior. O registro original foi extraído antes da criação de PRODUCT.md; nenhuma intenção de marca adicional foi inferida naquele registro.

Evidência: `painel_ado.html`, estilos do escopo Plano Mestre e função `vPlanoMestre`; captura `Plano-Mestre-2.1.png` de 1440 × 900. O código define os tokens; a captura confirma sua aplicação na vista preenchida. Os nomes descritivos deste documento mapeiam valores existentes, sem criar uma API de tokens nova na aplicação.

A extensão ADO 2.2 documentada em 14/10/2026 acrescenta entrada por conta e administração de acesso, conforme PRODUCT.md e o contrato de superfície `.impeccable/surfaces/login-admin.md`. Ela preserva o logo, a família de sistema e os azuis existentes. A composição do login veio da referência do usuário; os valores e componentes foram extraídos de `ado-access.css`, `ado-access.js` e do modal existente em `painel_ado.html`. Não foi criada uma composição visual intermediária nem uma identidade nova.

Evidência da extensão: `desktop-login.png`, `desktop-admin.png`, `desktop-own-password.png`, `desktop-bulk-password.png`, `desktop-visitor.png`, `mobile-login.png`, `mobile-panel.png` e `mobile-admin.png`, em `C:/Users/OBRAS 8/Documents/Codex/2026-10-13/co/ado-access-work/tests/outputs/`. A rodada de `access-ui-report.json` de 14/10/2026 às 16:09 UTC registra (39) verificações aprovadas, com viewports desktop (1440 × 1000) e mobile (390 × 844). As contas e os dados são sintéticos; as capturas comprovam apresentação e os testes verificam os fluxos da interface. A aplicação das permissões no banco, a função de administração, contas reais e a ativação coordenada do site e do EXE continuam pendentes de validação em produção.

**Key Characteristics:**
- Superfícies grafite sólidas no Plano Mestre.
- Tabela e Gantt alinhados por linha, com cabeçalho e colunas fixos.
- Densidade de dados, hierarquia de EAP e números tabulares.
- Cores semânticas acompanhadas por textos, formas e legenda.
- Logo ADO preservado; escopo visual restrito ao módulo.
- Login em marinho com fotografia de obra fornecida pelo usuário e uma ação principal.
- Administração centralizada, permissões por aba e seleção em lote com perfil visível.

## Colors

Grafite em camadas tonais, texto claro e cores funcionais. O frontmatter é a fonte normativa dos valores; os nomes abaixo contextualizam os usos.

### Primary

- **Azul de avanço (`p-ac`)**: preenchimento das barras percentuais e indicador de destino durante reordenação.
- **Azuis de seleção (`drawer-active`, `ado-blue`)**: item ativo da navegação lateral e aba ativa, respectivamente; são valores distintos preservados da implementação.
- **Verde de ação (`button-new`)**: cadastro de item e ações de criação herdadas.

- **Azul de acesso (`ado-blue`)**: ação Entrar no painel, aba selecionada da administração e marcação dos checkboxes; reutiliza o valor do ADO.

### Secondary

- **Planejada / Em andamento / Concluída / Atrasada / Marco (`plan`, `run`, `done`, `late`, `ms`)**: barras, tags e legenda. A cor da barra pode ser configurada por item, quando fornecida como hexadecimal de seis dígitos; portanto a paleta de status não é uma restrição a toda barra.
- **Laranja de hoje (`today`)**: linha vertical da data atual e etiqueta no eixo.
- **Cor de foco (`focus`)**: contorno de controles dentro do Plano Mestre.

### Neutral

- **Fundo grafite (`p-bg`)**, **superfície de dados (`p-s1`)** e **superfície de cabeçalho (`p-s2`)**: separação da área de trabalho, quadro e eixo.
- **Fundo lateral (`drawer-bg`)** e **cabeçalho geral (`header-bg`)**: enquadramento da vista sem fotografia.
- **Texto principal (`p-tx`)**, **texto secundário (`p-mu`)** e **detalhes (`detail-text`)**: hierarquia dos dados; controles herdados usam `control-text`.
- **Divisórias (`p-ln`, `strong-divider`)**: limites das linhas, coluna fixa, toolbar e eixo temporal.
- **Grupo (`row-group`)**, **hover de linha (`row-hover`)**, **trilha de progresso (`progress-track`)**, **dependências (`dependency`)**: distinções funcionais no quadro.
- Campos e botões secundários ainda usam cores azuladas herdadas (`field-bg`, `field-border`, `button-secondary`); não foram uniformizados para grafite puro.

- **Marinho de entrada (`auth-navy`)**, **campo de login (`auth-input-bg`, `auth-input-border`)**, **texto de apoio (`auth-muted`, `auth-footer`)**, **rótulo (`auth-label`)** e **placeholder (`auth-placeholder`)**: papéis do login, sem converter o Plano Mestre para esta paleta.
- **Foco de acesso (`auth-focus`)**, **erro de entrada (`auth-error`)** e **hover da ação (`auth-hover`)**: estados próprios da extensão; o foco do Plano Mestre permanece `focus`.
- **Administração (`admin-tab-bg`, `admin-tab-border`, `admin-tab-text`, `admin-divider`)**, **perfil (`admin-role-bg`, `admin-role-text`)** e **permissões (`admin-permission-border`, `admin-permission-text`)**: abas, linhas de contas e caixas selecionáveis.
- **Modal (`access-modal-bg`, `access-modal-backdrop`)** e **seleção em lote (`bulk-bg`)**: enquadram a tarefa atual. Excluir selecionados reutiliza o vermelho de ação destrutiva herdado (`button-danger`). O laranja permanece no logo original; a variável `--auth-orange` declarada não pinta um novo controle no login.

## Typography

A família existente é Segoe UI, com Arial e sans-serif como alternativas. Ela atende texto de interface e dados; não há fonte display, escala geométrica ou proporção tipográfica declarada. O uso atual em título é documentado como herança, sem estabelecer uma identidade display para futuras superfícies.

- **Title**: título compacto do módulo; peso e entrelinha são herdados do cabeçalho geral.
- **Stat**: valores dos indicadores; no breakpoint pequeno passam a (15px).
- **Body**: base da interface e do estado vazio.
- **Activity**: nomes das atividades; grupos recebem peso (700).
- **Control**: botões da toolbar e escala temporal. **Field**: busca e seleção de status, com peso normal herdado.
- **Label**: cabeçalhos de tabela em caixa alta. Datas, duração e WBS usam (12px); legenda (11px); rótulos de indicadores e barras (11.5px).
- A área de Plano Mestre utiliza `font-variant-numeric: tabular-nums`. Rótulos longos de atividade e barras são recortados com reticências; nomes completos permanecem disponíveis em títulos e edição.

Na extensão, a mesma família é herdada do `html,body` do painel. `auth-headline` é o título do formulário e reduz para (28px) no breakpoint de acesso. `auth-body` descreve o apoio do formulário; `auth-field` e `auth-action` usam o mesmo tamanho, com pesos distintos. `auth-label` é o rótulo externo aos campos. `auth-caption` é o texto sobre a fotografia, com largura máxima (24ch). Apoio de acesso usa (13px), rodapé e Mostrar/Ocultar (12px). Administração herda texto e botões de (14px), com botões em peso (700); perfis e detalhes das contas usam (12px), eventos usam (13px). Nenhuma fonte externa foi adicionada.

## Layout

Desktop: shell em grade com menu lateral herdado, cabeçalho compacto, abas horizontais roláveis e área útil flexível. O título ocupa o cabeçalho de altura mínima (50px); o conteúdo tem padding (12px 18px). Indicadores precedem toolbar e quadro; a coluna vertical usa gap do token `module-gap`.

O quadro compartilha uma rolagem horizontal e vertical para tabela e Gantt. Cabeçalho sticky (54px), dividido em duas faixas temporais de (27px); cada linha tem (38px). As colunas fixas compactas somam (504px): (54px 250px 70px 52px 78px). Com detalhes, somam (838px), acrescentando (110px 92px 132px). A árvore indenta cada nível em (16px), mais inset local (4px). Toolbar agrupa cadastro/busca/filtro, expansão/detalhes, escala/data atual e exportação/impressão; os grupos quebram conforme espaço disponível.

No breakpoint (900px), menu vira drawer, toolbar rola horizontalmente, busca reduz para (170px), dois indicadores e ação de detalhes ficam ocultos. O quadro usa altura (72vh), tabela fixa de (280px), colunas (48px 168px 64px), ocultando início/duração/detalhes. O padding do conteúdo vira (10px). O breakpoint herdado (1050px) fixa o menu em (230px). Não há evidência de um layout mobile alternativo por cartões.

As escalas temporais usam (30px/dia), (12px/dia), (7px/dia) e (3.2px/dia) para dias, semanas, quinzenas e meses. Impressão possui regras próprias: superfícies claras, toolbar/ações/legenda ocultas; a demanda imprime a tabela e o Gantt é reduzido conforme largura. A impressão não redefine o tema de tela.

Login desktop: grade fixa na viewport, coluna esquerda `minmax(390px,42%)` e fotografia no espaço restante. O painel do formulário usa padding `clamp(24px,5vw,76px)`, altura mínima (100vh), logo (144 × 116px), formulário de largura máxima (390px) e alinhamento vertical por margem automática. A legenda sobre a fotografia fica a (64px) do rodapé e a (48px) das laterais. A fotografia é recortada por `center/cover`; não é colocada atrás dos campos.

No breakpoint de acesso (780px), o login vira uma coluna, a fotografia e sua legenda ficam ocultas, o painel usa (100dvh) e padding (28px), o logo vira (110 × 90px) e o formulário ocupa a largura disponível. A administração passa suas permissões de duas colunas para uma, e cada conta passa de linha horizontal para pilha. O recipiente da modal usa largura `min(880px,100%)`; a classe de administração limita sua largura máxima a (900px), mas não expande a largura base de (880px). O inset da viewport é (24px) no desktop e (12px) no mobile; a altura máxima é `calc(100dvh - 48px)` ou `calc(100dvh - 24px)`, com rolagem interna.

Abas da administração quebram linha com gap (8px) e margem inferior (22px). A grade de permissões usa gap (10px); seleção em lote agrupa checkbox geral, contagem, exclusão e limpeza numa faixa flexível com gap (12px). A navegação em uso conserva o Plano Mestre na antiga posição de Configurações; Configurações permanece ao final, quando liberada. Nenhuma regra de layout do Plano Mestre foi transferida para a entrada ou a administração.

## Elevation & Depth

Profundidade do núcleo vem de fundos sólidos, divisórias finas e camadas sticky. Menu lateral e Plano Mestre não recebem sombra de cartão. A aba ativa conserva a sombra azul herdada, e o texto da barra conserva uma sombra curta de legibilidade: ambas ficam no sidecar. O destino de arraste usa uma linha interna no topo. Não há regra global de ausência de sombras para o aplicativo.

Movimento observado: controles pressionados reduzem para escala (.97); chevron gira ao abrir; linhas, ações e barras têm transições breves. `prefers-reduced-motion: reduce` desliga transições no escopo; centralização de hoje também respeita essa preferência. Não há animação de entrada prescrita.

A extensão usa marinho sólido no formulário e na modal, com bordas finas. A modal fica sobre um backdrop escuro, sem sombra nova; cards do painel continuam com as sombras herdadas. A fotografia do login tem gradiente vertical de transparente até `rgba(3,17,29,.84)` após (52%) da altura para sustentar a legenda. O azul do botão de entrada escurece no hover; pressionar usa escala (.985), removida em `prefers-reduced-motion: reduce`. Não há transição nem animação de entrada adicional no login.

## Shapes

Toolbar, quadro e estado vazio usam cantos progressivamente mais suaves. Botões e campos compartilham `control`; segmentos usam recipiente `segment` e botão `segment-button`. Barra de tarefa e chip compartilham `chip-bar`, sem confundir suas funções. Ícones de tarefa são círculos, fases/subfases usam pequenos quadrados, marcos usam losangos; barra de grupo tem pontas descendentes. O logo ADO é um ativo preservado, não uma forma a redesenhar.

Login, abas de administração, permissões e faixa de seleção reutilizam o raio `control`. A modal base usa `access-modal`; perfil usa `chip-bar`. Os checkboxes de permissões e seleção de linha têm dimensão (17 × 17px) e azul de marcação. São controles nativos; o documento não aumenta seus alvos por inferência nem converte a tag de perfil em botão.

## Components

### Buttons

Cadastro: verde de ação, altura (32px), padding (0 12px). Secundário: fundo azulado herdado, mesma altura e raio. Botões da toolbar têm peso (600), foco com outline (2px) e offset (1px), compressão ao pressionar. O código não define mudança específica de fundo no hover desses botões; não foi inventada aqui. Botão de detalhes pressionado recebe `button-pressed`.

### Inputs / Fields

Busca e seleção de status: altura (32px), raio `control`, fundo e borda herdados. Busca desktop com largura (250px). O foco segue o contorno do escopo. Não há estados próprios de erro ou disabled na toolbar documentada.

### Chips

Tags de status no modo detalhes usam texto da cor de status e `color-mix` a (18%) sobre transparente, com fallback neutro. Padding (2px 7px), tamanho (10.5px), peso (700). Não são botões nem filtros interativos.

### Cards / Containers

Toolbar: fundo `p-s1`, borda `p-ln`, padding (8px 10px). Quadro: mesmo fundo/borda, raio `schedule`, altura mínima (300px), overflow auto. Estado vazio: largura máxima (560px), padding (36px 30px), raio `empty`, pequeno SVG de cronograma e ação de cadastro; sem fotografia.

### Navigation

Menu lateral mantém logo, ícones SVG e nomes existentes. No Plano Mestre, itens têm altura (46px) e texto (14px); seleção é azul sólido. As abas têm altura mínima (32px), texto (12.5px), padding (5px 10px), sem quebra de linha; a faixa permite rolagem horizontal. A aba ativa conserva estilos herdados; a documentação não troca a navegação dos demais módulos.

### Time scale selector

Grupo segmentado com fundo `segment-bg`, padding (2px), borda `p-ln` e botões (26px). Seleção por `aria-pressed`, fundo `segment-selected` e texto branco. Usa dias, semanas, quinzenas e meses; seu tratamento de foco é o mesmo dos demais controles.

### Integrated task table and Gantt

Uma atividade corresponde a uma linha e a uma barra ou marco. Avanço usa trilha de (5px) e percentual textual. Barra de tarefa tem altura (22px), começa a (8px) do topo, mistura a cor a (28%) com `bar-base`, mostra preenchimento de progresso e recebe contorno crítico quando aplicável. Grupo tem altura (10px); marco usa quadrado girado de (14px). Dependências são SVG; caminho crítico é realçado; linha de base é uma faixa curta clara. O marcador hoje atravessa a área temporal e possui etiqueta no cabeçalho.

Ações de linha usam SVG inline (16px), botões (26px), aparecem em hover ou `focus-within`, e recebem hover `segment-selected`. Em dispositivos sem hover aparecem abaixo da linha focada. São funções existentes, não uma biblioteca geral de botões pequenos.

### Login 2.2

Formulário único sobre marinho, com logo ADO existente e rótulos E-mail e Senha. Os campos têm altura (48px), padding (0 14px), raio `control` e contorno próprio; o campo de senha reserva (72px) à direita para Mostrar/Ocultar. O foco dos campos e botões de acesso tem outline (2px) e offset (3px) em `auth-focus`. E-mail usa `autocomplete="username"`; senha usa `current-password`; ambos são obrigatórios.

Entrar no painel ocupa a largura do formulário, tem altura (48px) e margem superior (24px). No envio, fica disabled, com opacidade (.6), cursor de espera e texto Entrando…. A senha é limpa após a tentativa. Erros aparecem no próprio formulário com `role="alert"`, cor `auth-error` e reserva de altura (1.5em). A necessidade de conta é explicada em texto, com solicitação ao administrador.

A fotografia `ado-login-obra.png` foi fornecida pelo usuário e incorporada como ativo local em 14/10/2026; não foi gerada nem obtida de banco de imagens neste trabalho. Sua transformação na interface é o recorte `center/cover` e o gradiente descrito acima. O logo `ado-logo-main.png` é o ativo incumbente. As capturas da pasta de teste são evidência da implementação, não assets de produção.

### Administração 2.2

Administrador abre uma modal central com Usuários, Histórico, Permissões, Novo usuário e Configuração. As abas usam padding (9px 13px), raio `control`, fundo marinho e seleção azul; o foco segue `auth-focus`. O código não define hover de cor próprio para as abas.

Usuários apresenta nome em destaque, e-mail e Ativo/Bloqueado em texto secundário, tag de perfil e botão Gerenciar. As linhas têm gap (16px), padding vertical (16px) e divisor. Histórico usa eventos com divisor, ator, horário e contagem; a lista tem altura máxima (330px) e rolagem. As tags de perfil são informativas, com padding (4px 8px).

Permissões apresenta seletor de pessoa, perfil, Conta ativa e checkboxes por módulo. Cada rótulo selecionável tem padding (12px), borda `admin-permission-border` e raio `control`; Todas e Nenhuma alteram a seleção. O texto explica que uma conta sem abas não acessa módulos e que administradores veem todas as abas. Novo usuário herda a grade de formulário, com Nome, E-mail, Senha inicial e Perfil; o rótulo registra mínimo (12 caracteres). Criar usuário e Salvar permissões reutilizam o verde de ação existente. A aba Configuração apresenta as regras em texto.

### Modal e confirmação da própria senha

A modal base conserva `role="dialog"`, `aria-modal="true"` e título associado por `aria-labelledby`. Ao abrir, o primeiro campo, seletor ou botão recebe foco; na ausência deles, Fechar. Tab e Shift+Tab circulam entre elementos visíveis e habilitados; Escape aciona Fechar. Ao fechar, o foco volta ao elemento anterior, se ele ainda estiver conectado ao documento. A confirmação de senha foca diretamente o campo Sua senha, usa `current-password` e erro com `role="alert"`.

Acessar Configurações e Confirmar exclusão usam a senha da própria conta. O botão Confirmar fica disabled durante a solicitação; a senha é limpa no sucesso e na falha. Uma falha conserva a modal e informa o erro; cancelar uma exclusão conserva a seleção. O contorno específico `auth-focus` cobre login, abas administrativas e botões da faixa de seleção; os demais controles da modal mantêm o foco nativo/herdado observado.

### Perfis e navegação de acesso

A interface oculta abas não liberadas e exibe nome, perfil e Sair no rodapé do menu. Visitante mantém leitura, busca, visualização e impressão; controles de alteração/exclusão ficam ocultos ou disabled e arraste do Plano Mestre é desativado. Usuário acessa e edita as abas liberadas, confirma a própria senha para excluir e para abrir Configurações; a confirmação de Configurações dura (5 minutos) no estado da interface. Administrador acessa as abas e a administração após entrar, sem nova confirmação de senha nesse fluxo. A conexão é exibida em campos readonly, com chave pública mascarada.

Esses comportamentos estão implementados na interface e foram exercitados com autenticação simulada. Ocultar controles, mostrar readonly ou registrar uma captura não prova autorização no banco. A efetividade das políticas e dos serviços em produção está pendente de ativação e verificação coordenadas.

### Seleção e exclusão em lote

Um checkbox com nome acessível Selecionar registro para exclusão acompanha cada ação Excluir elegível. A faixa apresenta Selecionar registros visíveis, estado parcial nativo `indeterminate`, contagem, Excluir selecionados e Limpar seleção. A exclusão fica disabled sem seleção. A seleção é limitada ao módulo/obra atuais e é limpa ao navegar; o fluxo aceita registros de uma mesma tabela por exclusão. A confirmação de irreversibilidade ocorre antes da solicitação; usuários comuns confirmam a própria senha e administradores seguem sem nova senha. Faixa, marcas e perfil ficam ocultos na impressão.

## Do's and Don'ts

### Do:
- **Do** manter o escopo destas decisões no Plano Mestre e preservar o logo ADO.
- **Do** alinhar cada atividade à sua barra, marco ou grupo no mesmo cronograma.
- **Do** conservar textos de status, legenda e formas junto às cores semânticas.
- **Do** preservar foco visível, navegação por teclado e redução de movimento implementados.
- **Do** usar os valores extraídos como referência da versão atual e revalidar alterações em telas pequenas.

- **Do** preservar a distinção entre os tokens de foco e paleta do Plano Mestre e os da extensão de acesso.
- **Do** manter a fotografia fornecida na região do login prevista pelo contrato de superfície, com origem e recorte registrados.
- **Do** manter foco da modal, estados de envio e erros acessíveis ao revisar os fluxos de acesso.
- **Do** tratar contas e dados das capturas como testes sintéticos e validar a autorização em produção durante a ativação coordenada.

### Don't:
- **Don’t** aplicar automaticamente o fundo grafite sem fotografia aos demais módulos.
- **Don’t** inventar uma escala de cores, uma metáfora de marca ou componentes ausentes para preencher esta documentação.
- **Don’t** promover controles pequenos, recortes de rótulos ou heranças visuais em regras para novas superfícies.
- **Don’t** substituir o logo por texto, fotografia ou um símbolo novo.

- **Don't** inferir segurança do banco a partir da aparência dos perfis, de campos readonly ou das capturas de teste.
- **Don't** publicar dados e contas sintéticos usados na verificação como conteúdo de produção.

Não canonizado nem reparado nesta documentação: alvos compactos de expansão (18 × 22px) e ações (26 × 26px), inferiores a um alvo confortável de toque; fonte de sistema no título como herança, sem identidade display própria; algumas cores/sombra de controles e abas herdadas do restante do painel. Esses fatos descrevem limites da implementação, sem justificar sua repetição em futuras superfícies. Nenhuma auditoria completa de contraste ou interação é alegada pela captura.
