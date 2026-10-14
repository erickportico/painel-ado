---
{
  "name": "Painel ADO — Plano Mestre",
  "description": "Sistema visual implementado exclusivamente na tabela de atividades e no Gantt do Plano Mestre.",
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
    "bar-base": "#1f242c"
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
    "empty": "16px"
  },
  "spacing": {
    "inset": "2px",
    "tight": "6px",
    "control-gap": "8px",
    "module-gap": "10px",
    "group-gap": "14px",
    "tree-indent": "16px",
    "view-inline": "18px"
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
    }
  }
}
---

# Design System: Painel ADO — Plano Mestre

## Overview

**Creative North Star: "Tabela de tarefas e Gantt escuros da referência do usuário"**

Este registro descreve somente o Plano Mestre do aplicativo de acompanhamento de obras ADO. A direção factual fornecida pelo usuário foi uma referência escura de tarefas e Gantt; a implementação integra a tabela de atividades e o cronograma em uma superfície grafite, preservando o logo ADO e as funcionalidades existentes. Não é uma nova identidade para o aplicativo inteiro.

O escopo começa quando o Plano Mestre está ativo: o fundo fotográfico e suas sobreposições são removidos dessa vista, o cabeçalho fica compacto e a tabela compartilha linhas e rolagem com o Gantt. Os outros módulos continuam com sua aparência anterior. Não existe PRODUCT.md; nenhuma intenção de marca adicional foi inferida.

Evidência: `painel_ado.html`, estilos do escopo Plano Mestre e função `vPlanoMestre`; captura `Plano-Mestre-2.1.png` de 1440 × 900. O código define os tokens; a captura confirma sua aplicação na vista preenchida. Os nomes descritivos deste documento mapeiam valores existentes, sem criar uma API de tokens nova na aplicação.

**Key Characteristics:**
- Superfícies grafite sólidas no Plano Mestre.
- Tabela e Gantt alinhados por linha, com cabeçalho e colunas fixos.
- Densidade de dados, hierarquia de EAP e números tabulares.
- Cores semânticas acompanhadas por textos, formas e legenda.
- Logo ADO preservado; escopo visual restrito ao módulo.

## Colors

Grafite em camadas tonais, texto claro e cores funcionais. O frontmatter é a fonte normativa dos valores; os nomes abaixo contextualizam os usos.

### Primary

- **Azul de avanço (`p-ac`)**: preenchimento das barras percentuais e indicador de destino durante reordenação.
- **Azuis de seleção (`drawer-active`, `ado-blue`)**: item ativo da navegação lateral e aba ativa, respectivamente; são valores distintos preservados da implementação.
- **Verde de ação (`button-new`)**: cadastro de item e ações de criação herdadas.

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

## Typography

A família existente é Segoe UI, com Arial e sans-serif como alternativas. Ela atende texto de interface e dados; não há fonte display, escala geométrica ou proporção tipográfica declarada. O uso atual em título é documentado como herança, sem estabelecer uma identidade display para futuras superfícies.

- **Title**: título compacto do módulo; peso e entrelinha são herdados do cabeçalho geral.
- **Stat**: valores dos indicadores; no breakpoint pequeno passam a (15px).
- **Body**: base da interface e do estado vazio.
- **Activity**: nomes das atividades; grupos recebem peso (700).
- **Control**: botões da toolbar e escala temporal. **Field**: busca e seleção de status, com peso normal herdado.
- **Label**: cabeçalhos de tabela em caixa alta. Datas, duração e WBS usam (12px); legenda (11px); rótulos de indicadores e barras (11.5px).
- A área de Plano Mestre utiliza `font-variant-numeric: tabular-nums`. Rótulos longos de atividade e barras são recortados com reticências; nomes completos permanecem disponíveis em títulos e edição.

## Layout

Desktop: shell em grade com menu lateral herdado, cabeçalho compacto, abas horizontais roláveis e área útil flexível. O título ocupa o cabeçalho de altura mínima (50px); o conteúdo tem padding (12px 18px). Indicadores precedem toolbar e quadro; a coluna vertical usa gap do token `module-gap`.

O quadro compartilha uma rolagem horizontal e vertical para tabela e Gantt. Cabeçalho sticky (54px), dividido em duas faixas temporais de (27px); cada linha tem (38px). As colunas fixas compactas somam (504px): (54px 250px 70px 52px 78px). Com detalhes, somam (838px), acrescentando (110px 92px 132px). A árvore indenta cada nível em (16px), mais inset local (4px). Toolbar agrupa cadastro/busca/filtro, expansão/detalhes, escala/data atual e exportação/impressão; os grupos quebram conforme espaço disponível.

No breakpoint (900px), menu vira drawer, toolbar rola horizontalmente, busca reduz para (170px), dois indicadores e ação de detalhes ficam ocultos. O quadro usa altura (72vh), tabela fixa de (280px), colunas (48px 168px 64px), ocultando início/duração/detalhes. O padding do conteúdo vira (10px). O breakpoint herdado (1050px) fixa o menu em (230px). Não há evidência de um layout mobile alternativo por cartões.

As escalas temporais usam (30px/dia), (12px/dia), (7px/dia) e (3.2px/dia) para dias, semanas, quinzenas e meses. Impressão possui regras próprias: superfícies claras, toolbar/ações/legenda ocultas; a demanda imprime a tabela e o Gantt é reduzido conforme largura. A impressão não redefine o tema de tela.

## Elevation & Depth

Profundidade do núcleo vem de fundos sólidos, divisórias finas e camadas sticky. Menu lateral e Plano Mestre não recebem sombra de cartão. A aba ativa conserva a sombra azul herdada, e o texto da barra conserva uma sombra curta de legibilidade: ambas ficam no sidecar. O destino de arraste usa uma linha interna no topo. Não há regra global de ausência de sombras para o aplicativo.

Movimento observado: controles pressionados reduzem para escala (.97); chevron gira ao abrir; linhas, ações e barras têm transições breves. `prefers-reduced-motion: reduce` desliga transições no escopo; centralização de hoje também respeita essa preferência. Não há animação de entrada prescrita.

## Shapes

Toolbar, quadro e estado vazio usam cantos progressivamente mais suaves. Botões e campos compartilham `control`; segmentos usam recipiente `segment` e botão `segment-button`. Barra de tarefa e chip compartilham `chip-bar`, sem confundir suas funções. Ícones de tarefa são círculos, fases/subfases usam pequenos quadrados, marcos usam losangos; barra de grupo tem pontas descendentes. O logo ADO é um ativo preservado, não uma forma a redesenhar.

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

## Do's and Don'ts

### Do:
- **Do** manter o escopo destas decisões no Plano Mestre e preservar o logo ADO.
- **Do** alinhar cada atividade à sua barra, marco ou grupo no mesmo cronograma.
- **Do** conservar textos de status, legenda e formas junto às cores semânticas.
- **Do** preservar foco visível, navegação por teclado e redução de movimento implementados.
- **Do** usar os valores extraídos como referência da versão atual e revalidar alterações em telas pequenas.

### Don't:
- **Don’t** aplicar automaticamente o fundo grafite sem fotografia aos demais módulos.
- **Don’t** inventar uma escala de cores, uma metáfora de marca ou componentes ausentes para preencher esta documentação.
- **Don’t** promover controles pequenos, recortes de rótulos ou heranças visuais em regras para novas superfícies.
- **Don’t** substituir o logo por texto, fotografia ou um símbolo novo.

Não canonizado nem reparado nesta documentação: alvos compactos de expansão (18 × 22px) e ações (26 × 26px), inferiores a um alvo confortável de toque; fonte de sistema no título como herança, sem identidade display própria; algumas cores/sombra de controles e abas herdadas do restante do painel. Esses fatos descrevem limites da implementação, sem justificar sua repetição em futuras superfícies. Nenhuma auditoria completa de contraste ou interação é alegada pela captura.
