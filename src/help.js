import { EVENTS, PATHOGEN_AGENTS, TRAITS } from "./constants.js";
import {
  GEOLOGICAL_STAGES,
  NEGATIVE_TRAITS,
  NEGATIVE_TRAIT_RULES,
  TRAIT_DEPENDENCIES,
  TRAIT_STAGE,
} from "./geology.js";
import { ARENA_FOUNDATIONAL_TRAITS } from "./arena.js";
import {
  ECOLOGICAL_DOMAIN_STALEMATE_ROUNDS,
  ECOLOGICAL_DOMAIN_LOW_PRESSURE_ROUNDS,
} from "./state.js";

const traitLabel = (name) => `${TRAITS[name][0]} ${name}`;
const section = (title) => `§ ${title}`;

const NEGATIVE_HELP_TRAITS = new Set(NEGATIVE_TRAITS);
const chronologicalNegativeTraits = () =>
  [...NEGATIVE_HELP_TRAITS].sort((a, b) => {
    const stageIndex = (trait) => {
      const id = NEGATIVE_TRAIT_RULES[trait]?.stage;
      return id
        ? (GEOLOGICAL_STAGES.find((stage) => stage.id === id)?.index ?? 999)
        : -1;
    };
    return (
      stageIndex(a) - stageIndex(b) ||
      Object.keys(TRAITS).indexOf(a) - Object.keys(TRAITS).indexOf(b)
    );
  });

function chronologicalStageTraits(stage) {
  const traits = Object.keys(TRAITS).filter(
      (trait) =>
        !NEGATIVE_HELP_TRAITS.has(trait) &&
        TRAIT_STAGE[trait] === stage.id,
    ),
    pending = new Set(traits),
    ordered = [],
    requiredOrder = new Map(
      (stage.required ?? []).map((trait, index) => [trait, index]),
    ),
    sameStageDependencies = (trait) => {
      const deps = TRAIT_DEPENDENCIES[trait] ?? {};
      return [
        ...(deps.lineage ?? []),
        ...(deps.active ?? []),
        ...(deps.lineageAny ?? []),
        ...(deps.historical ?? []),
      ].filter((dependency) => traits.includes(dependency));
    },
    dependents = new Map(traits.map((trait) => [trait, []])),
    requiredPriority = (trait, seen = new Set()) => {
      if (requiredOrder.has(trait)) return requiredOrder.get(trait);
      if (seen.has(trait)) return Infinity;
      const nextSeen = new Set([...seen, trait]);
      return Math.min(
        Infinity,
        ...(dependents.get(trait) ?? []).map((dependent) =>
          requiredPriority(dependent, nextSeen),
        ),
      );
    };

  for (const trait of traits)
    for (const dependency of sameStageDependencies(trait))
      dependents.get(dependency)?.push(trait);

  const compare = (a, b) => {
    if (a === "Respiração anaeróbia") return -1;
    if (b === "Respiração anaeróbia") return 1;
    return (
      requiredPriority(a) - requiredPriority(b) ||
      traits.indexOf(a) - traits.indexOf(b)
    );
  };

  while (pending.size) {
    const ready = [...pending]
      .filter((trait) =>
        sameStageDependencies(trait).every(
          (dependency) => !pending.has(dependency),
        ),
      )
      .sort(compare);
    const next = ready[0] ?? [...pending].sort(compare)[0];
    ordered.push(next);
    pending.delete(next);
  }
  return ordered;
}

export const HOW_TO_MUTATION_GROUPS = Object.freeze([
  ...GEOLOGICAL_STAGES.map((stage) => ({
    title: `${stage.group} · ${stage.period}`,
    traits: chronologicalStageTraits(stage),
  })).filter((group) => group.traits.length),
  {
    title: "Mutações negativas · a partir do 2º Ciclo",
    traits: chronologicalNegativeTraits(),
  },
]);

function mutationCatalogLines() {
  return HOW_TO_MUTATION_GROUPS.flatMap((group) => [
    section(group.title),
    ...group.traits.map(
      (name) => `${traitLabel(name)}: ${TRAITS[name][1]}`,
    ),
  ]);
}

function earthTimelineLines() {
  return GEOLOGICAL_STAGES.map((stage) => {
    if (stage.id === "hadean")
      return `${stage.group} · ${stage.period}: ⚪ Respiração anaeróbia → reproduzir → Quimiossíntese → Casa fértil; avance quando quiser após cumprir os três passos`;
    const cycles = stage.cycles?.length
        ? stage.cycles
            .map(
              (traits, index) =>
                `${index + 1}º Ciclo — ${traits.length ? traits.map(traitLabel).join(" + ") : "transição"}`,
            )
            .join("; ")
        : stage.required.length
          ? stage.required.map(traitLabel).join(" → ")
          : "fase de diversificação, sem inovação obrigatória";
    return `${stage.group} · ${stage.period}: ${cycles}`;
  });
}

function ecologicalEventLines() {
  return EVENTS.map(
    ({ icon, name, description }) => `${icon} ${name}: ${description}`,
  );
}

function negativeMutationRuleLines() {
  return chronologicalNegativeTraits().map((trait) => {
    const rule = NEGATIVE_TRAIT_RULES[trait] ?? {},
      stage = rule.stage
        ? GEOLOGICAL_STAGES.find((entry) => entry.id === rule.stage)?.period
        : null,
      dependencies = [
        ...(rule.lineage ?? []),
        ...(rule.lineageAny ?? []),
      ],
      timing = stage ? `desde ${stage}` : "desde o 2º Ciclo",
      prerequisite = dependencies.length
        ? `; requer ancestralidade de ${dependencies.join(" ou ")}`
        : "",
      somatic = rule.somatic
        ? "; também pode surgir como alteração somática por exposição patogênica quando compatível"
        : "; apenas hereditária";
    return `Disponibilidade — ${traitLabel(trait)}: ${timing}${prerequisite}${somatic}.`;
  });
}

export function howToPlayLines() {
  const arenaFoundations = [...ARENA_FOUNDATIONAL_TRAITS]
      .map(traitLabel)
      .join(" e "),
    pathogens = Object.values(PATHOGEN_AGENTS)
      .map(({ icon, name }) => `${icon} ${name}`)
      .join(", ");

  return [
    section("Objetivo e estrutura da partida"),
    "Invenit é um jogo evolutivo em tabuleiro 8×8. Brancas e Pretas alternam turnos controlando populações de organismos representadas pelas formas do xadrez. Selecione uma peça para ver as ações legais e escolha uma casa destacada; quando uma linhagem não possui ação legal, a vez pode avançar automaticamente.",
    `Há duas formas de encerrar uma partida competitiva: extinção total de uma linhagem ou Domínio Ecológico. O Domínio Ecológico é resolvido pela população ativa quando ambos os lados ficam sem ações legais ou quando passam ${ECOLOGICAL_DOMAIN_STALEMATE_ROUNDS} rodadas sem captura bem-sucedida e nenhuma captura está disponível. O lado com mais organismos vence. Ovos e sementes não contam como população ativa.`,
    "Formas de xadrez definem geometria e capacidade reprodutiva. Rei, Peão, Cavalo, Bispo, Torre e Rainha mantêm suas trajetórias oficiais quando a evolução libera movimento ou captura; características biológicas determinam quais dessas ações estão disponíveis.",

    section("Hadeano"),
    "O Hadeano é o prólogo da campanha Vida na Terra. Um único Rei cinza representa o ancestral comum e já começa com a primeira inovação metabólica — ⚪ Respiração anaeróbia — visível em Vantagens Evolutivas. Ao ser ativado novamente, o ancestral se divide em um Rei branco e um Rei preto que herdam esse metabolismo e podem consumir casas férteis para sustentar a divisão basal. Ainda sem Locomoção Primitiva, eles expandem sua presença por reprodução; capturas surgem quando as populações entram em contato. O núcleo 4×4 é fértil e as duas camadas externas ☠️ permanecem como limite ambiental letal.",
    "Respiração anaeróbia já pertence ao ancestral comum quando o jogador assume o controle. O tutorial do Hadeano acompanha a reprodução, a descoberta de Quimiossíntese e a Casa fértil. Antes de Locomoção Primitiva, organismos não se deslocam voluntariamente para casas vazias: expandem a população por reprodução e podem capturar quando há contato. Em Vida na Terra, você pode avançar para o Arqueano assim que concluir os três marcos, sem esperar o resultado competitivo.",

    section("Tabuleiro, terreno e recursos"),
    "🟩 Até o Ediacarano, casas férteis representam alimento ambiental abundante e podem sustentar Vivificação de qualquer linhagem apta. Do Cambriano em diante, esse recurso fica restrito a Fotossíntese, Mixotrofia, Herbívoro e Onívoro. 🟥 Casas hostis oferecem 50% de risco ambiental por exposição normal. Capturas que matam sem gerar descendência deixam 🦴 carcaça por três rodadas e uma perturbação 🟥 na primeira; Necrófagos e Onívoros Oportunistas podem Vivificar a carcaça. Alimentação predatória que gera descendência deixa 💩 fezes por três rodadas: fotossintéticos e mixotróficos as reciclam automaticamente em fertilidade, enquanto Coprofagia permite consumi-las para gerar até um descendente. ☠️ marca ambiente letal: entrar ou pousar causa morte certa. 🟫 Barreiras bloqueiam trajetórias salvo adaptações específicas.",
    `${traitLabel("Carapaça")} reduz o risco ambiental das criaturas e ${traitLabel("Voo")} permite atravessar casas hostis, embora pousar nelas continue arriscado. ${traitLabel("Dormência")} atua exclusivamente nas sementes fotossintéticas: em terreno hostil elas suspendem dispersão e germinação e evitam o risco ambiental comum até a condição melhorar.`,
    "Nos ambientes aquáticos iniciais, recursos férteis consumidos podem se recuperar. A partir do Devoniano, o habitat passa a mudar organicamente conforme as gerações avançam: a fertilidade mantém a dinâmica celular, enquanto a hostilidade avança por frentes contíguas de escorrimento.",
    `${traitLabel("Granívoro")} surge a partir do Carbonífero depois de ${traitLabel("Herbívoro")} ou ${traitLabel("Onívoro")}, com ${traitLabel("Locomoção Terrestre")} e Gimnospermas já registradas. A característica permite consumir uma semente 🌰 adversária alcançável e usar o alimento na reprodução normal da forma da peça. Sementes podem compartilhar a casa com criaturas; aos 3 turnos tornam-se maduras, continuam dispersando-se enquanto procuram casa fértil e, quando encontram uma casa verde vazia, passam um turno como broto 🌱 antes de se estabelecer como prole vegetal.`,

    section("Movimento, captura e formas evolutivas"),
    `${traitLabel("Predação")} libera captura segundo a geometria da peça. Antes de ${traitLabel("Locomoção Primitiva")}, inclusive no Hadeano e no início do Arqueano, organismos podem capturar quando há contato, mas não se deslocam voluntariamente para casas vazias. Toda captura alimentar válida de uma linhagem com Predação ou Mixotrofia pode gerar reprodução. ${traitLabel("Multicelularismo")} protege contra captura enquanto o agressor ainda não possui ${traitLabel("Ingestão")}; com Ingestão, o predador pode consumir presas unicelulares ou multicelulares. Patógenos e outras causas de morte continuam seguindo suas próprias regras. ${traitLabel("Locomoção Primitiva")} permite um deslocamento de uma casa para espaço fértil. ${traitLabel("Locomoção Articulada")} libera a geometria completa da peça, ainda com destino fértil, e ${traitLabel("Percepção Espacial")} amplia capturas ao longo dessas trajetórias; para Cavalos, o salto já é a trajetória completa.`,
    `${traitLabel("Simetria Bilateral")} antecede os planos corporais. Peão é a forma basal exclusiva das linhagens fotossintéticas; ${traitLabel("Multicelularismo")} libera Rei, ${traitLabel("Trepadeira")} abre Cavalo, ${traitLabel("Gimnospermas")} abre Bispo, ${traitLabel("Angiospermas")} abre Torre e a combinação de Angiospermas com ${traitLabel("Madeira")} abre Rainha. Rei é a forma basal das linhagens puramente predatórias. ${traitLabel("Vertebrado")} e ${traitLabel("Artrópode")} são mutuamente exclusivos e habilitam ${traitLabel("Locomoção Articulada")}. Vertebrados predatórios podem seguir Rei → Cavalo → Bispo → Torre → Rainha; Artrópodes predatórios partem do Rei e ficam limitados a Cavalo e Bispo nas formas derivadas.`,
    `${traitLabel("Locomoção Terrestre")} remove a dependência de casas férteis para terminar movimentos e capturas, independentemente do período geológico, mas acrescenta 1 ao custo energético reprodutivo dos animais até a evolução de ${traitLabel("Respiração Pulmonar")}, que elimina esse custo energético. ${traitLabel("Escavador")}, ${traitLabel("Escalador")} e ${traitLabel("Voo")} interagem de formas diferentes com barreiras.`,
    `${traitLabel("Adrenalina")} pode transformar uma tentativa de captura em fuga diagonal, com o agressor avançando para a casa abandonada; ocupa o mesmo locus funcional de evasão de ${traitLabel("Velocidade")}. ${traitLabel("Serotonina")} atua no lado oposto da interação: quando certas defesas frustram uma captura e o agressor sobrevive, ele pode encerrar o turno reposicionando-se uma casa adjacente vazia válida.`,
    `${traitLabel("Pulo")} permite atravessar um organismo durante deslocamentos, enquanto ${traitLabel("Jatopropulsão")} exige pelo menos cinco casas livres para gerar um impulso de até dez casas, com no máximo uma curva de 90°. ${traitLabel("Ecolocalização")} acrescenta uma correção diagonal terminal à trajetória normal.`,
    `${traitLabel("Rastejante")} surge no Carbonífero após ${traitLabel("Locomoção Terrestre")}. Nas bordas, Peões e Reis atravessam diretamente um passo para o lado oposto; Cavalo, Bispo, Torre e Rainha só cruzam seguindo a própria geometria e encerram o movimento na primeira casa em que reaparecem.`,
    `${traitLabel("Movimento Lateral")} especializa artrópodes terrestres: percorre a linha horizontalmente e pode trocar de posição com o primeiro aliado encontrado; a troca encerra a ação. ${traitLabel("Serpenteamento")} permite alcançar qualquer casa livre da linha horizontal imediatamente superior ou inferior: a rota entra pela casa diretamente acima ou abaixo e segue horizontalmente até o destino, sempre por casas livres de peças, barreiras e terreno hostil. ${traitLabel("Trilhas")} cria uma rede temporária: aliados portadores podem percorrer marcas conectadas e acrescentar uma nova casa, enquanto o uso renova as marcas percorridas.`,
    `${traitLabel("Escansão")} exige Escalador e Vertebrado e percorre verticalmente a coluna; ao encontrar primeiro um aliado, pode trocar de posição com ele. ${traitLabel("Bioadesão")} exige Escalador e, quando a criatura já está na borda, transforma as 28 casas do perímetro numa rota contínua que pode dobrar cantos; o primeiro organismo encontrado bloqueia, e um aliado pode ser usado para troca. ${traitLabel("Arborícola")} exige Escalador: numa das oito direções, atravessa uma sequência contínua de criaturas fotossintéticas aliadas e pousa na primeira casa livre logo depois do dossel. ${traitLabel("Forésia")} surge no Jurássico após Sociabilidade e Locomoção Terrestre: Peão, Rei, Cavalo e Bispo podem atravessar uma sequência contínua de criaturas aliadas não fotossintéticas e pousar na primeira casa livre depois delas; Torre e Rainha deixam de expressar a característica, que permanece no Legado Genético.`,
    `${traitLabel("Tigmotaxia")} transforma os quatro cantos em pontos de continuação: depois de um deslocamento não ofensivo que termina num canto, permite seguir uma ou duas casas por uma borda adjacente. ${traitLabel("Deslizamento")} oferece um passo adicional vazio após entrar em casa fértil. ${traitLabel("Recuo")} exige Predação, Locomoção Terrestre e Velocidade ativa e permite retornar à origem depois de uma captura adjacente bem-sucedida. Bipedalismo, Tigmotaxia, Deslizamento e Recuo compartilham a regra de uma única continuação locomotora por ação.`,
    `${traitLabel("Bipedalismo")} permite um segundo deslocamento da mesma criatura quando a primeira movimentação termina em casa vazia; capturas e demais ações encerram a vez. ${traitLabel("Manada")} desloca aliados conectados uma casa na mesma direção do primeiro movimento do líder.`,
    `${traitLabel("Hipermetamorfose")} especializa a metamorfose dos Artrópodes: ao emergir da pupa, Cavalo recebe uma única ação com geometria de Bispo e Bispo recebe uma única ação com geometria de Cavalo; a carga só é consumida quando essa geometria complementar é usada. ${traitLabel("Recrutamento em Massa")} exige Artrópode terrestre, Eusocialidade e Percepção Espacial; quando outro portador aliado está adjacente à presa, permite uma captura coletiva a até duas casas alinhadas, sem atravessar obstáculos.`,
    `${traitLabel("Hierarquia")} não sacrifica automaticamente: durante a defesa por Sociabilidade, recomenda um membro considerando incapacidade reprodutiva atual, valor da peça, mutações negativas, mutações positivas e utilidade posicional. ${traitLabel("Superorganismo")} sinaliza os portadores aliados e usa a heurística de prioridade da IA para indicar o membro e o movimento mais promissores, sem executar a decisão.`,
    `${traitLabel("Caça Cooperativa")} ativa quando o agressor e pelo menos mais um portador aliado estão adjacentes à presa; nessa situação, Espinhos e Chifre são neutralizados. ${traitLabel("Mutualismo")} atua apenas entre dois portadores aliados adjacentes de ramos energéticos opostos e devolve 1 Energia a cada um quando reproduz.`,
    `${traitLabel("Movimento proteano")} substitui as estratégias anteriores do locus de evasão e pode deslocar aleatoriamente a vítima antes da captura. ${traitLabel("Interceptação preditiva")} neutraliza especificamente essa fuga, sem interferir nas demais defesas.`,

    `${traitLabel("Córtex Pré-Frontal")} destaca, ao selecionar uma criatura, uma melhor posição ofensiva e uma melhor posição defensiva segundo as regras atuais do tabuleiro. No Neógeno, essa inovação sucede ${traitLabel("Polegar Opositor")} e prepara ${traitLabel("Neocórtex Desenvolvido")}; a característica superior preserva essa capacidade de análise e acrescenta sua própria previsão de resposta adversária.`,

    section("Reprodução, gerações e mutações"),
    "Reprodução comum consome recurso fértil quando a estratégia da criatura exige esse recurso. Cada tentativa gera a ninhada completa ou pode ser infrutífera: a chance-base de sucesso é 90% até 15 indivíduos ativos, 80% entre 16 e 23, 70% entre 24 e 31 e 60% com 32 ou mais. Uma Vivificação infrutífera que consome Casa Fértil custa zero Energia reprodutiva e recupera exatamente 1 Energia, até o máximo da peça. No ramo predatório, o Rei basal gera 3 descendentes, Cavalo 3, Bispo/Torre 2 e Rainha 1; Artrópodes dobram essa base até o teto 6. No ramo fotossintético, Peão e o Rei multicelular inicial mantêm produção-base 3; linhagens vegetais mais derivadas reduzem essa base para 2.",
    "Locomoção, captura, fuga e reprodução compartilham uma única reserva de Energia. Peão fotossintético: 5 Energia, movimento 1, reprodução 4. Reis basais predatórios e Reis fotossintéticos multicelulares: 8 Energia, movimento 1, reprodução 5. Nas demais formas: Cavalo 8/2/6, Bispo 8/2/6, Torre 11/3/8 e Rainha 14/4/10 (Energia/movimento/reprodução). Uma peça que passa seu turno próprio sem gastar Energia recupera 1. Respiração aeróbia devolve 1 Energia após reprodução; Locomoção Terrestre acrescenta 1 ao custo reprodutivo dos animais e Respiração Pulmonar elimina esse custo energético. Precocidade Sexual reduz a maturidade em uma rodada, até o mínimo de uma. Ovulação Induzida aumenta em 10 pontos percentuais a chance de sucesso da reprodução sexuada, até 95%.",
    `${traitLabel("Dopamina")} reduz em uma rodada a parcela de pressão ecológica ou competitiva da recuperação depois de alimentação reprodutiva, preservando o custo metabólico. ${traitLabel("Testosterona")}, ${traitLabel("Corticosteroides")} e ${traitLabel("Forrageamento")} ocupam o locus de orientação da prole: priorizam, respectivamente, ataque, segurança e proximidade de aliados fotossintéticos. ${traitLabel("Tropismo")} orienta proles fotossintéticas para zonas próximas de outra fertilidade disponível, e ${traitLabel("Ocitocina")} atua como critério social posterior.`,
    `Cada nascimento tem 1/3 de chance de mutação; durante 🌄 Tempestade Solar, todo nascimento sofre mutação. Em cada novo Ciclo ou fase, essa distribuição normal vale desde a abertura, mas cada lado possui uma garantia independente: se chegar à 2ª rodada sem obter uma mutação hereditária em descendente, seu próximo descendente com alguma mutação elegível recebe uma mutação garantida. A garantia respeita cronologia, dependências, incompatibilidades e a pressão de inovações do Ciclo, e é consumida se a mutação surgir naturalmente antes disso. Descendentes multicelulares usam a maturidade própria da peça, modificada por ${traitLabel("Precocidade Sexual")}. Uma reprodução bem-sucedida consome Energia segundo a forma; adaptações e desvantagens podem devolver Energia ou criar dívida energética. ${traitLabel("Respiração aeróbia")} devolve 1 Energia após o investimento reprodutivo.`,
    `${traitLabel("Multicelularismo")} introduz senescência, infertilidade natural por idade e encerra a reprodução predatória primordial generalista: ${traitLabel("Predação")} continua permitindo capturas, enquanto a reprodução por captura passa a exigir uma especialização alimentar. Animais multicelulares anteriores a ${traitLabel("Simetria Bilateral")} entram em senescência aos 13, tornam-se naturalmente inférteis aos 16 e têm morte natural certa aos 24. Com Simetria Bilateral, a senescência começa aos 25, a infertilidade natural aos 30 e a morte certa aos 48. Linhagens fotossintéticas usam essa mesma curva longa. A infertilidade impede apenas novas reproduções; gestações, ovos, sementes e outras proles já iniciadas continuam seu desenvolvimento normal.`,
    `Antes de ${traitLabel("Reparo Celular")}, a chance de entrar no ramo de mutações negativas é dobrada. Reparo Celular normaliza essa pressão para os valores de referência do jogo e também reduz de 50% para 25% a chance de alteração somática negativa por exposição a patógenos.`,

    section("Genética e legado"),
    "Cada característica hereditária ocupa um locus diploide com dois alelos. Alelos dominantes podem se expressar com uma cópia; recessivos podem permanecer ocultos e reaparecer por herança ou recombinação. O painel separa Vantagens Evolutivas e Desvantagens Evolutivas que diferenciam a peça, Genes Recessivos ocultos e o Legado Genético da linhagem.",
    `${traitLabel("Reprodução Sexuada")} substitui a reprodução basal individual em casas férteis e sementes por acasalamento entre dois portadores reprodutivamente aptos e metabolicamente disponíveis, preservando rotas reprodutivas especializadas como predação, necrofagia e outras adaptações próprias. O casal pode usar uma casa fértil ocupada por qualquer um dos dois ou uma semente armazenada por Coletor. Quando a inovação surge numa ninhada com pelo menos dois descendentes, dois fundadores expressam a característica; ninhadas unitárias ainda não originam essa inovação. Cada descendente sexual recebe um alelo de cada progenitor por locus. Pré-requisitos evolutivos usam a história da própria linhagem; perder uma característica depois não apaga automaticamente as inovações derivadas já alcançadas.`,
    section("Legado Genético"),
    "Além da história evolutiva da linhagem, o Legado Genético reúne características hereditárias expressas por todas as peças vivas do tabuleiro. Essas características continuam produzindo normalmente seus efeitos mecânicos e deixam as listas fenotípicas diferenciais. A moldura do tabuleiro é contextual: uma característica estabelecida pode reaparecer ali quando estiver criando uma ação, produzindo um efeito naquele turno ou reagindo a uma ação legal. Se surgir uma peça que não expresse uma característica estabelecida, ela também retorna automaticamente às Vantagens Evolutivas ou Desvantagens Evolutivas das peças que a possuem.",
    "Perdas e mutações negativas entram no pool a partir do segundo Ciclo da campanha; na Arena, elas seguem as regras próprias desse cenário.",
    section("Disponibilidade das mutações negativas"),
    "As mutações negativas espontâneas exigem o 2º Ciclo da campanha. O período abaixo é o período geológico mínimo; pré-requisitos usam a ancestralidade da própria linhagem. Na Arena, a cronologia é ignorada, mas essas mutações continuam fora do construtor inicial e seus pré-requisitos permanecem válidos.",
    `${traitLabel("Assimetria Flutuante")} impede que o portador seja escolhido como parceiro-alvo de Reprodução Sexuada, embora ele ainda possa iniciar o acasalamento e escolher outro parceiro. ${traitLabel("Ataxia")} ocupa o locus negativo motor com Deficiência Motora e tem 25% de chance de desviar uma ação MOVE para outro destino legal da mesma criatura quando houver alternativa. ${traitLabel("Anemia Falciforme")} ocupa o locus de comprometimento metabólico com Insuficiência Respiratória e anula especificamente a redução de uma rodada fornecida por Respiração aeróbia.`,
    ...negativeMutationRuleLines(),

    section("Os três cenários"),
    "Em Vida na Terra, vencer o ciclo e concluir o período são objetivos separados. O tabuleiro mostra a população ativa e os requisitos de progressão. Quando o período estiver concluído, você pode avançar ou continuar jogando no mesmo tabuleiro. Se o ciclo já terminou, também pode iniciar outro no mesmo período. No último período, a opção é Concluir campanha.",
    "Nas inovações exigidas para avançar, certas descobertas precisam ser demonstradas em jogo: execute o uso indicado ou observe o efeito passivo. Quando não há demonstração prática exigida, descobrir basta.",
    "Vida na Terra: campanha histórica. O Hadeano introduz ⚪ Respiração anaeróbia como primeira inovação metabólica e pode ser concluído sem vitória competitiva. O Arqueano começa sem nenhuma nova mutação: herda Respiração anaeróbia nas linhagens fundadoras. No Eoarqueano, cada lado estabelece primeiro 🟢 Fotossíntese; somente depois 👾 Predação pode surgir naquela linhagem, preservando a ordem histórica das fontes de energia. A partir do Cambriano, os fundadores animais são canônicos e corporalmente opostos: Brancas seguem Vertebrados e Pretas seguem Artrópodes, cada qual com forma e mutações pré-definidas compatíveis com o período geológico. Dentro do mesmo período, cada lado preserva sua própria linhagem corporal entre Ciclos, usando os representantes mais derivados já registrados daquele lado como fundadores quando disponíveis, mesmo que tenham sido extintos antes do encerramento da partida.",
    "Abertura geológica: no Hadeano, o núcleo 4×4 é fértil e as duas camadas externas ☠️ permanecem jogáveis, mas são letais. No Arqueano · 1º Ciclo, o núcleo 4×4 é fértil, a segunda camada é 🟥 hostil e a camada externa é ☠️ letal; as linhagens já herdam Respiração anaeróbia, Fotossíntese é a primeira inovação energética possível e Predação só se torna elegível para cada lado depois desse marco. No 2º Ciclo, o núcleo fértil se expande para 6×6 e resta apenas uma camada externa 🟥 hostil; Reparo Celular passa a ser a inovação didática principal e Transferência Horizontal torna-se uma possibilidade opcional para linhagens predatórias. No 3º Ciclo, o tabuleiro aquático começa integralmente fértil e Dormência é liberada exclusivamente para a linhagem fotossintética; seu efeito permanece associado às sementes quando elas surgem posteriormente. As posições iniciais das formas basais arqueanas variam dentro da faixa habitável, preservando a progressão de fundadores próximos para disposições gradualmente mais dispersas até as posições canônicas dos períodos posteriores.",
    "Cenários Alternativos: também começa no prólogo hadeano e preserva linhagens sobreviventes entre Ciclos. Quando Vertebrados e Artrópodes já estão disponíveis, a seed define o plano corporal de um lado e o oponente recebe obrigatoriamente o plano oposto; os perfis só usam mutações cuja estreia já ocorreu até o período atual. Mutações futuras continuam bloqueadas, enquanto eventos elegíveis usam pesos uniformes e podem se repetir. As fases com quatro fundadores usam o mesmo conjunto canônico balanceado de posições.",
    `Arena: cada lado começa com duas linhagens projetadas nas posições canônicas balanceadas. No Ramo Animal, o plano corporal é decidido primeiro: Vertebrado ou Artrópode. Depois disso, o construtor exibe apenas mutações compatíveis com o plano escolhido, e o adversário recebe automaticamente o plano corporal oposto. Respiração anaeróbia é basal e ${arenaFoundations} entram automaticamente quando exigidos como fundações estruturais. Dependências também são completadas automaticamente, todas as mutações iniciais selecionadas começam expressas e a cronologia geológica é ignorada, mantendo pré-requisitos e incompatibilidades. Entre fases, cada lado pode realizar até duas substituições genéticas sem trocar o plano corporal herdado.`,
    "Modos de controle: 2 jogadores alterna os dois lados localmente; Contra o computador entrega as Pretas à IA; Computador × computador automatiza ambos os lados. A dificuldade Fácil prioriza aleatoriedade, Médio usa decisões coerentes e Difícil usa busca e contramedidas mais fortes.",

    section("Vida na Terra: linha evolutiva obrigatória"),
    "A sequência abaixo mostra as inovações obrigatórias que abrem cada etapa. Outras mutações opcionais podem surgir quando seus requisitos e sua janela permitem.",
    ...earthTimelineLines(),
    `Herança dos fundadores históricos: após o Arqueano, ${traitLabel("Reparo Celular")} já integra os fundadores de Vida na Terra; depois do Ediacarano, os fundadores animais dos períodos seguintes já carregam ${traitLabel("Simetria Bilateral")}. Assim essas duas normalizações surgem como inovação em seu período e passam a compor o ponto de partida posterior.`,

    section("Ramos energéticos e alimentação"),
    `${traitLabel("Fotossíntese")} e ${traitLabel("Predação")} são identidades energéticas hereditárias e mutuamente exclusivas nas mutações comuns. ${traitLabel("Mixotrofia")} combina suas funções básicas: pode explorar fertilidade e reproduzir por capturas válidas, mas continua dependendo de ${traitLabel("Ingestão")} contra presas multicelulares e não recebe automaticamente a eficiência de dietas especializadas.`,
    `${traitLabel("Carnívoro")} devolve 1 Energia quando a reprodução vem de uma presa não fotossintética; ${traitLabel("Herbívoro")} faz o mesmo com presas fotossintéticas e, do Cambriano em diante, também permite Vivificar usando casas férteis. ${traitLabel("Onívoro")} reúne as duas eficiências e o acesso herbívoro às casas verdes. Capturas que matam sem gerar descendência deixam 🦴 carcaça, usada por ${traitLabel("Necrófago")} e, com menor eficiência, por ${traitLabel("Onívoro Oportunista")}. Alimentação predatória que gera descendência deixa 💩 fezes; ${traitLabel("Coprofagia")} permite a não fotossintéticos converter esse resíduo em até um descendente. ${traitLabel("Canibalismo")} consome uma criatura aliada sem gerar descendentes, reduzindo diretamente a população; em organismos multicelulares, o consumo pode deixar 💩.`,

    section("Estratégias reprodutivas"),
    `O desenvolvimento reprodutivo alterna entre imediato, ${traitLabel("Ovíparo")}, ${traitLabel("Ovíparos Amniotas")}, ${traitLabel("Ovovivíparo")} e ${traitLabel("Vivíparo")}. Apenas uma modalidade desse locus fica expressa por vez, embora outras variantes possam permanecer recessivas.`,
    `${traitLabel("Ovíparo")} cria ovo móvel; ${traitLabel("Ovíparos Amniotas")} permite escolher postura a até três casas; ${traitLabel("Ovovivíparo")} carrega a prole por três rodadas e depois deposita ovo adjacente; ${traitLabel("Vivíparo")} dá à luz após três rodadas. ${traitLabel("Incubação")} protege ovos adjacentes contra ${traitLabel("Ovífagia")}, e ${traitLabel("Lactação")} amadurece uma cria juvenil adjacente.`,
    `${traitLabel("Ooteca")} é exclusiva de Artrópodes ovíparos: depois de uma reprodução fértil bem-sucedida fica preparada e, se o portador morrer, libera uma prole ao redor. ${traitLabel("Metamorfose")} permite à cria artrópode empupar por uma rodada e emergir uma forma acima, até Bispo.`,
    `${traitLabel("Partenogênese")} funciona como fallback: quando um portador de Reprodução Sexuada está apto, possui recurso reprodutivo e não tem parceiro sexual legal, pode gerar exatamente uma prole sem recombinação. ${traitLabel("Canibalismo Sexual")} consome o parceiro normal e força duas proles recombinadas; ${traitLabel("Cópula Agressiva")} forma com ele o locus de conflito sexual e usa inimigo adjacente compatível como parceiro de uma única prole, mas um alvo com a mesma mutação mata o agressor antes da reprodução.`,
    `${traitLabel("Canibalismo Filial")} só aparece quando a criatura carece da Energia necessária para reproduzir, não possui captura inimiga legal e pode alcançar uma cria direta ainda juvenil; consumi-la restaura a Energia reprodutiva necessária sem gerar descendência. ${traitLabel("Matrifagia")} ocupa o locus de estratégia juvenil com Pedogênese: uma cria juvenil consome o progenitor primário alcançável e amadurece imediatamente. Essas mortes por consumo não deixam carcaça nem acionam Ooteca, Fragmentação ou Tanatose.`,
    `${traitLabel("Longevidade")} reduz em 50% o risco de morte natural por idade. ${traitLabel("Imortalidade Biológica")} ocupa o mesmo locus e zera apenas a morte natural por envelhecimento, permanecendo vulnerável a captura, ambiente, patógenos, veneno e mutações letais. ${traitLabel("Fertilidade Longeva")} é independente: remove apenas a infertilidade natural por idade.`,
    `${traitLabel("Pele Glandular")}, ${traitLabel("Escamas")}, ${traitLabel("Pelos")} e ${traitLabel("Penas")} formam o locus de tegumento e se substituem na expressão. ${traitLabel("Osteodermos")} é independente; ${traitLabel("Pelos")} integra a precedência mamaliana de ${traitLabel("Lactação")} e ${traitLabel("Roedor")} neutraliza Madeira em capturas.`,
    `Defesas de contato estruturais usam um único cálculo multiplicativo: ${traitLabel("Contorcionismo")} reduz 5%, ${traitLabel("Corpo Gelatinoso")} 10%, ${traitLabel("Esclerotização")} 20% e ${traitLabel("Escamas")} 20%. Corpo Gelatinoso e Esclerotização são autoexcludentes; Contorcionismo pode coexistir com Corpo Gelatinoso, mas não com Esclerotização.`,
    `${traitLabel("Exibição deimática")}, ${traitLabel("Tanatose")} e ${traitLabel("Ofuscamento por movimento")} integram o locus de evasão com Adrenalina, Velocidade e Movimento proteano. Exibição deimática recua o agressor; Tanatose pode trazer a criatura de volta quando o captor sai, exceto contra Necrófago; Ofuscamento exige pelo menos dois aliados adjacentes com a mesma característica.`,
    `${traitLabel("Toxicidade")} intoxica o agressor após uma captura de contato: ele perde o próximo turno próprio, tem respostas defensivas reativas suspensas e perde 1 Energia. ${traitLabel("Veneno")} substitui Toxicidade na expressão e mantém sua consequência letal após dois turnos próprios.`,
    `${traitLabel("Mimetismo")} agora redireciona 25% dos ataques elegíveis para uma criatura aliada do agressor adjacente ao alvo. ${traitLabel("Mimetismo Agressivo")} é uma especialização ofensiva que tem 25% de chance de neutralizar a primeira defesa comportamental aplicável do alvo.`,
    `${traitLabel("Construtor de Nicho")} permite, apenas nos quatro cantos do tabuleiro, Vivificar uma casa ortogonal adjacente vazia para criar uma barreira. ${traitLabel("Zoorremediação")} é sua especialização ediacarana opcional e neutraliza a casa hostil de chegada depois que a criatura sobrevive ao risco ambiental. ${traitLabel("Antropização")} mantém separadamente sua construção pós-reprodução.`,
    `${traitLabel("Neurodivergência")} é uma especialização cognitiva opcional do Neógeno. No início da ação da criatura, contam-se aliados nas 8 casas adjacentes: com 0 aliados, Hiperfoco permite uma segunda ação completa consecutiva com a mesma criatura, sem avançar o turno entre as duas; com exatamente 1 aliado, não há modificador; com 2 ou mais, a criatura age normalmente e depois entra em Sobrecarga por 2 turnos próprios. ${traitLabel("Neocórtex Desenvolvido")} reduz essa Sobrecarga para 1 turno próprio e não altera o Hiperfoco.`,

    section("Ramo fotossintético"),
    `${traitLabel("Fotossíntese")} fertiliza a casa após permanência suficiente quando há espaço ao redor. Com 24 ou mais organismos ativos, a criação de nova fertilidade por fotossíntese entra em pressão populacional e pode pausar.`,
    `${traitLabel("Embriófitas")} amplia a fertilização e ${traitLabel("Traqueófitas")} permite reprodução usando fertilidade adjacente. Na progressão de formas, ${traitLabel("Multicelularismo")} libera Rei, ${traitLabel("Trepadeira")} libera Cavalo, ${traitLabel("Gimnospermas")} introduz sementes móveis e libera Bispo, ${traitLabel("Angiospermas")} amplia a fertilização para casas neutras ocupadas por aliados e libera Torre, e ${traitLabel("Madeira")} libera Rainha quando combinada a Angiospermas.`,
    `${traitLabel("Endozoocoria")}, ${traitLabel("Epizoocoria")}, ${traitLabel("Sinzoocoria")} e ${traitLabel("Mirmecocoria")} formam um locus de dispersão animal: 🍎/🌶️ usam consumo e 💩, 🌾 acompanha Pelos ou Penas, 🌰 pode ficar armazenada por Coletor e 🍒 aproveita Artrópodes eusociais. ${traitLabel("Capsaicina")} especializa Endozoocoria.`,
    `${traitLabel("Haustório")} drena a Casa Fértil sob uma planta inimiga adjacente sem matar o hospedeiro e recupera 1 Energia; como Vivificar é recalculado a partir da fertilidade atual, o círculo verde do hospedeiro desaparece automaticamente quando aquela era sua única fonte reprodutiva. ${traitLabel("Carnivoria")} ocupa o locus alternativo de nutrição vegetal: captura um heterótrofo adjacente sem deslocamento e guarda uma reserva que reduz em 2 o custo da próxima reprodução. ${traitLabel("Armadilha Deceptiva")} especializa Carnivoria e pode contracapturar um agressor após uma defesa bem-sucedida.`,
    `${traitLabel("Hemiepifitismo")} usa a geometria da forma para capturar exclusivamente plantas inimigas, representando substituição competitiva do hospedeiro sem Vivificação predatória. ${traitLabel("Sismonastia")} tem 25% de chance de bloquear uma captura e fecha temporariamente a planta, suspendendo Fotossíntese expansiva e reprodução no próximo turno próprio.`,
    `${traitLabel("Polinização Deceptiva")} pode converter uma captura frustrada por um Artrópode em uma única prole sexual. ${traitLabel("Mimetismo Sexual")} especializa essa estratégia: um Artrópode situado a até duas casas de cada planta pode funcionar como ponte e ampliar a área da Reprodução Sexuada. ${traitLabel("Monocarpismo")} é incompatível com Semelparidade: cada investimento consome uma Vivificação e Energia reprodutiva; com 1–4 cargas, a floração terminal libera até 4/6/8/10 sementes a até três casas e mata a planta.`,

    section("Patógenos e pressão populacional"),
    `Surtos usam três agentes em uma progressão didática: Vírus a partir do Proterozoico, Bactérias a partir do Ediacarano e Fungos a partir do Cambriano. Cada agente pode ter até duas rotas: Vírus por contato ou via sexual; Bactérias por trilha ou via fecal; Fungos por expansão ambiental ou por esporos. Para manter cada partida legível, o primeiro surto efetivo de um Ciclo fixa um único agente e uma única rota; qualquer outro surto naquele Ciclo só pode repetir o mesmo perfil, e a escolha é liberada novamente no Ciclo seguinte.`,
    `No ciclo seguinte à primeira descoberta de ${traitLabel("Reprodução Sexuada")}, surtos virais ecológicos também podem assumir rota sexual. A partir do Siluriano, surtos bacterianos podem assumir rota fecal. A partir do Devoniano, surtos fúngicos podem usar esporos ◌: focos 🍄 liberam partículas que se dispersam por até três rodadas, com no máximo quatro simultâneas por surto; o contato pode causar exposição e um esporo maduro pode germinar em novo foco.`,
    `Na rota fecal, hospedeiros infectados contaminam 💩 produzidas por reprodução trófica; tocar o resíduo pode transmitir e ${traitLabel("Coprofagia")} implica ingestão direta. Fezes continuam visualmente iguais e perdem a contaminação quando são consumidas, recicladas ou expiram.`,
    `Na rota fecal, organismos puramente fotossintéticos reciclam as fezes sem adoecer; mixótrofos continuam suscetíveis. ${traitLabel("Resistência")} impede completamente infecções ecológicas, inclusive sexual e fecal, enquanto ${traitLabel("Imunodeficiência")} anula essa proteção.`,
    `Cada exposição efetiva pode causar uma alteração somática negativa, limitada a uma por surto e não herdável. ${traitLabel("Reparo Celular")} reduz essa chance; ${traitLabel("Resistência")} reduz a mortalidade de surtos ligados à pressão populacional.`,
    `A partir do Proterozoico, populações dominantes com pelo menos 17 organismos podem sofrer surtos demográficos; o agente sorteado respeita a estreia geológica disponível naquele período. Quanto maior a diferença numérica, maior a chance, até o teto do sistema. Com 24 ou mais organismos ativos, a criação de nova fertilidade é interrompida e casas férteis desocupadas começam a se esgotar progressivamente; ao atingir 36 organismos ativos, a pressão populacional também pode desencadear um evento ecológico severo; secas de captura a partir de 18 rodadas podem antecipar esse gatilho quando existem ao menos 28 organismos ativos.`,

    section("Eventos ecológicos"),
    "Eventos ecológicos entram na fila a partir da geração local G4 e depois a cada seis gerações. Em Vida na Terra, cada período possui pesos e eventos próprios; em Cenários Alternativos e Arena, os eventos elegíveis recebem peso uniforme e podem se repetir.",
    "Eventos de impacto extremo — Era Glacial, Erupção Vulcânica, Meteoro, Explosões de raios gama e Aquecimento Global — tornam cerca de 95% do tabuleiro hostil durante 5 turnos e suspendem temporariamente a mudança orgânica automática do tabuleiro. Erupções acrescentam um pequeno núcleo ☠️ de lava e Meteoros uma casa ☠️ de impacto; essas zonas ignoram Carapaça e também eliminam sementes dormentes, deixando substrato neutro ao fim do evento. Os demais eventos ambientais duram normalmente 10 rodadas. Surto Patogênico coexiste com o estado ambiental quando possível.",
    ...ecologicalEventLines(),

    section("Encerramento por Domínio Ecológico"),
    `Se Brancas e Pretas ficarem simultaneamente sem ações legais, a partida termina por Domínio Ecológico e a maior população ativa vence. No Hadeano, a regra é própria: o Domínio Ecológico é declarado assim que todas as 16 casas jogáveis do núcleo 4×4 estiverem ocupadas, depois de resolver qualquer morte letal já agendada; antes disso, o avanço hostil continua. Nas demais fases, após o turno 120, uma seca de ${ECOLOGICAL_DOMAIN_LOW_PRESSURE_ROUNDS} rodadas com no máximo uma opção ofensiva já caracteriza baixa pressão funcional; com nenhuma opção ofensiva, permanece o limite geral de ${ECOLOGICAL_DOMAIN_STALEMATE_ROUNDS} rodadas sem captura bem-sucedida.`,
    "A partir do Devoniano, a mudança orgânica automática do tabuleiro remodela o habitat conforme as gerações avançam: fertilidade evolui pela dinâmica celular e hostilidade se desloca por escorrimento contíguo e fica suspensa durante eventos de impacto extremo. Sementes e ovos também sofrem pressão ambiental: ao permanecerem em contato com casa hostil fazem um teste de mortalidade de 50% por rodada, sem repetir o teste dentro da mesma rodada; em casa letal são eliminados imediatamente. Essa dinâmica altera apenas o habitat; ela deixa de criar corredores artificiais, remover barreiras de forma especial ou reposicionar organismos para corrigir estagnação.",

    section("Controles, informação e acompanhamento"),
    "O Menu permite salvar a partida, importar um arquivo, consultar História evolutiva, Descobertas e Log da partida. Saves v26 e os legados ainda suportados são migrados para o schema v27 ao carregar; versões anteriores ao suporte de migração permanecem incompatíveis. História evolutiva mostra o período, o Ciclo e as próximas inovações; Descobertas organiza as observações nas abas Geologia, Ecologia e Biologia; o Log registra mudanças relevantes em ordem cronológica reversa.",
    "No tabuleiro, Fotossíntese 🟢 ou Predação 👾 permanecem sempre no núcleo da peça porque identificam o ramo energético e sua estratégia. A moldura periférica é contextual e causal: mostra somente mutações que estão criando uma possibilidade, produzindo um efeito naquele turno ou podendo reagir a uma ação legal, e omite uma mutação quando outra já explica integralmente as mesmas possibilidades naquele estado. A supressão não é uma hierarquia fixa: se duas mutações contribuem de formas diferentes para a mesma rota, ambas permanecem. 💤 Dormência é um efeito de semente e deixou de ocupar a moldura das peças; Voo pode desaparecer quando outra adaptação já oferece exatamente a mesma travessia sem que Voo reduza risco ambiental, mas Voo e Locomoção Terrestre continuam juntos quando um evita o risco da trajetória e o outro é necessário para o pouso. Quando uma mutação passiva realmente altera um resultado, um toast curto no topo do próprio tabuleiro explica a causa sem interromper a partida, como 🐇 Ovulação Induzida aumentando a chance de sucesso reprodutivo ou 🦏 Pele grossa bloqueando uma captura; falhas probabilísticas e passivos estruturais recorrentes permanecem silenciosos. No modo Computador × Computador, esses toasts são suprimidos e o Log continua sendo o registro detalhado. Defesas e contramedidas relevantes para uma captura possível também aparecem antes da tentativa. O fenótipo completo continua disponível no painel selecionado, mesmo quando suas mutações não ocupam a moldura. No painel, as descrições são resumos operacionais e mutações que produzem uma ação legal naquele turno aparecem primeiro e em negrito. O catálogo abaixo preserva as descrições completas. Vantagens e desvantagens diferenciais ficam separadas; Genes Recessivos permanecem ocultos no fenótipo, e mutações somáticas continuam visíveis no painel como alterações individuais. Círculos vermelhos indicam Ataques disponíveis. Círculos verdes indicam Vivificar: reprodução, parceiros sexuais, Brotamento, Metamorfose, fertilização por Parasitismo, construção ortogonal de 🧱 Construtor de Nicho nos cantos, recursos zoocóricos, reciclagem fotossintética de 💩, Necrofagia em 🦴 e Coprofagia em 💩. Como ataques podem falhar por defesas, o círculo vermelho indica a tentativa hostil, não uma captura garantida. A legenda sob o tabuleiro é contextual: mostra apenas terrenos, barreiras, carcaças, fezes, letalidade e sinais de ação visíveis naquele momento.",
    `${traitLabel("Neocórtex Desenvolvido")} permite observar a resposta adversária e usar ↻ uma vez para desfazer sua ação e a resposta observada; a nova linha de jogo passa a valer definitivamente naquele Ciclo.`,

    section("Catálogo completo de mutações"),
    "Este catálogo é gerado diretamente das definições atuais do jogo. Ícones e descrições abaixo são a referência oficial do Como Jogar.",
    ...mutationCatalogLines(),
  ];
}
