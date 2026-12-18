import type { DiagnosticTree } from '../schema'

export const diagnosticTreesP2: readonly DiagnosticTree[] = [
  {
    id: 'p0420-o2-catalyst',
    symptom: 'Luz de injeção acesa: P0420 (catalisador) ou P0130 / P0135 / P0141 (sondas lambda)',
    aliases: [
      'luz de injecao',
      'p0420',
      'p0130',
      'p0135',
      'p0141',
      'catalisador',
      'sonda lambda',
      'eficiencia do catalisador',
      'aquecedor sonda',
    ],
    dtcCodes: ['P0420', 'P0130', 'P0135', 'P0141'],
    system: 'exhaust',
    severity: 'attention',
    hypotheses: [
      {
        rank: 1,
        cause: 'Falha de ignição (P030x) ou combustível adulterado mascarando P0420',
        probability: 'high',
        partKind: 'plug',
      },
      {
        rank: 2,
        cause: 'Sonda lambda pré ou pós-catalisador lenta / aquecedor aberto (P0130/P0135/P0141)',
        probability: 'high',
        partKind: 'sensor',
      },
      {
        rank: 3,
        cause: 'Vazamento de escape antes da sonda pós (falsa entrada de oxigênio)',
        probability: 'medium',
        partKind: 'exhaustPipe',
      },
      {
        rank: 4,
        cause: 'Catalisador saturado ou derretido após uso prolongado com misfire',
        probability: 'medium',
        partKind: 'catalyst',
      },
    ],
    entryNodeId: 'obd2-dtc-triage',
    nodes: {
      'obd2-dtc-triage': {
        id: 'obd2-dtc-triage',
        kind: 'question',
        prompt:
          'Regra de ouro: NUNCA condene o catalisador antes de eliminar falhas de ignição. Ao ler os códigos OBD-II, quais DTCs aparecem junto?',
        method: 'obd2',
        expectedValue: 'Apenas P0420 ou P0130/P0135/P0141 — sem P0300, P0301, P0302 ou P0303 ativos',
        focusParts: ['ecu', 'catalyst', 'sensor'],
        safetyGate: 'diy',
        branches: [
          { label: 'Há P0300–P0303 (falha de ignição) junto', nextNodeId: 'misfire-first' },
          { label: 'Há P0135 ou P0141 (circuito do aquecedor da sonda)', nextNodeId: 'o2-heater-test' },
          { label: 'Apenas P0420 ou P0130 (sem falha de ignição)', nextNodeId: 'o2-live-compare' },
        ],
      },
      'misfire-first': {
        id: 'misfire-first',
        kind: 'conclusion',
        prompt:
          'Resolva primeiro a falha de ignição (velas 224019915R / bobinas individuais). Combustível não queimado entra no catalisador, dispara P0420 e pode superaquecer e destruir a cerâmica interna.',
        focusParts: ['plug', 'coil', 'catalyst'],
        safetyGate: 'caution',
        repairGuideId: 'spark-plugs',
      },
      'o2-heater-test': {
        id: 'o2-heater-test',
        kind: 'test',
        prompt:
          'Com o motor frio e o conector da sonda desconectado, meça a resistência do aquecedor (dois pinos da mesma cor) e a chegada de 12 V no chicote com a ignição ligada.',
        method: 'multimeter',
        expectedValue: 'Resistência do aquecedor: 3–15 Ω a 20 °C · Alimentação no chicote: ~12 V',
        focusParts: ['sensor', 'connector'],
        safetyGate: 'caution',
        branches: [
          { label: 'Resistência aberta (∞ Ω) ou fora de 3–15 Ω', nextNodeId: 'replace-o2-sensor' },
          { label: 'Resistência OK, mas falta 12 V no chicote', nextNodeId: 'o2-wiring-check' },
        ],
      },
      'o2-live-compare': {
        id: 'o2-live-compare',
        kind: 'test',
        prompt:
          'Com o motor aquecido (≥ 85 °C) em marcha lenta, compare no scanner OBD-II o gráfico da sonda pré-catalisador (B1S1) com a pós-catalisador (B1S2).',
        method: 'obd2',
        expectedValue: 'Sonda pré (B1S1) oscilando entre 0,1–0,9 V · Sonda pós (B1S2) estável em ~0,6–0,7 V',
        focusParts: ['sensor', 'catalyst', 'ecu'],
        safetyGate: 'diy',
        branches: [
          { label: 'Sonda pós acompanha a pré (espelhando 0,1–0,9 V)', nextNodeId: 'exhaust-leak-check' },
          { label: 'Sonda pré travada, muito lenta ou fora de 0,1–0,9 V', nextNodeId: 'replace-o2-sensor' },
          { label: 'Pré oscila e pós está estável (~0,6–0,7 V)', nextNodeId: 'fuel-quality-reset' },
        ],
      },
      'exhaust-leak-check': {
        id: 'exhaust-leak-check',
        kind: 'test',
        prompt:
          'Antes de condenar o catalisador, inspecione visualmente e por som se há vazamento de escape (sopro ou marca de fuligem) na flange do cabeçote, junta flexível ou rosca das sondas.',
        method: 'visual',
        expectedValue: 'Linha de escape vedada, sem sopro audível nem marcas escuras de fuligem nas juntas',
        focusParts: ['exhaustmanifold', 'catalyst', 'exhaustPipe'],
        safetyGate: 'caution',
        branches: [
          { label: 'Há vazamento de escape antes da sonda pós', nextNodeId: 'fix-exhaust-leak' },
          { label: 'Escape totalmente vedado e sem falhas de ignição', nextNodeId: 'catalyst-degraded' },
        ],
      },
      'replace-o2-sensor': {
        id: 'replace-o2-sensor',
        kind: 'conclusion',
        prompt:
          'Sonda lambda com aquecedor aberto ou resposta degradada. Substitua a sonda correspondente (pré ou pós) por peça OEM/NTK compatível com o B4D 1.0 SCe e apague a memória de falhas.',
        focusParts: ['sensor', 'catalyst'],
        safetyGate: 'shop-only',
        safetyWarning:
          'O escapamento e o catalisador atingem temperaturas extremas (> 400 °C). A remoção da sonda exige motor frio, chave vazada de 22 mm e cuidado para não espanar a rosca do catalisador.',
      },
      'o2-wiring-check': {
        id: 'o2-wiring-check',
        kind: 'conclusion',
        prompt:
          'Falha na alimentação do aquecedor da sonda. Verifique fusível do circuito de injeção no cofre, oxidação nos pinos do conector e continuidade do chicote até a central (UCE).',
        focusParts: ['connector', 'powerLines', 'ecu'],
        safetyGate: 'caution',
      },
      'fuel-quality-reset': {
        id: 'fuel-quality-reset',
        kind: 'conclusion',
        prompt:
          'A leitura das sondas indica catalisador operando normalmente no momento. O P0420 pode ter sido esporádico por combustível adulterado: abasteça em posto confiável, apague o DTC e monitore em 2 ciclos de condução.',
        focusParts: ['catalyst', 'fuelTank', 'sensor'],
        safetyGate: 'diy',
      },
      'fix-exhaust-leak': {
        id: 'fix-exhaust-leak',
        kind: 'conclusion',
        prompt:
          'Entrada falsa de oxigênio no escapamento engana a sonda pós-catalisador e gera P0420 falso. Repare a junta, flange ou malha flexível antes de trocar qualquer sensor ou catalisador.',
        focusParts: ['exhaustPipe', 'catalyst'],
        safetyGate: 'shop-only',
        safetyWarning:
          'Serviço sob o veículo exige elevador ou cavaletes certificados — nunca trabalhe sob o carro apoiado apenas no macaco.',
      },
      'catalyst-degraded': {
        id: 'catalyst-degraded',
        kind: 'conclusion',
        prompt:
          'Com ignição saudável, escape vedado e sonda pós espelhando a pré (0,1–0,9 V), a eficiência de armazenamento de oxigênio do catalisador está comprometida. Encaminhe para substituição do catalisador homologado.',
        focusParts: ['catalyst', 'exhaustmanifold'],
        safetyGate: 'shop-only',
        safetyWarning:
          'Remoção do catalisador exige elevador, motor totalmente frio e juntas novas. Não trafegue com catalisador entupido (risco de superaquecimento do cabeçote).',
      },
    },
  },

  {
    id: 'cold-rattle-vvt',
    symptom: 'Ruído metálico na partida a frio ou códigos P0011 / P0014 (VVT)',
    aliases: [
      'barulho partida a frio',
      'corrente batendo',
      'tec tec metalico',
      'p0011',
      'p0014',
      'variador de fase',
      'vvt',
      'tensionador corrente',
    ],
    dtcCodes: ['P0011', 'P0014'],
    system: 'lubrication',
    severity: 'attention',
    hypotheses: [
      {
        rank: 1,
        cause: 'Óleo baixo, vencido ou fora da especificação 5W-30 Renault RN0700',
        probability: 'high',
        partKind: 'oilfilter',
      },
      {
        rank: 2,
        cause: 'Solenoide de controle VVT travado, com tela obstruída ou bobina fora de faixa',
        probability: 'medium',
        partKind: 'sensor',
      },
      {
        rank: 3,
        cause: 'Variador de fase (phaser) ou tensionador hidráulico da corrente com desgaste',
        probability: 'medium',
        partKind: 'phaser',
      },
    ],
    entryNodeId: 'oil-spec-level-check',
    nodes: {
      'oil-spec-level-check': {
        id: 'oil-spec-level-check',
        kind: 'test',
        prompt:
          'Com o carro em piso plano e motor desligado há 5 min, verifique o nível na vareta e confirme se o óleo é 5W-30 sintético norma Renault RN0700 com menos de 10.000 km / 12 meses.',
        method: 'visual',
        expectedValue: 'Nível entre MIN e MAX · Óleo 5W-30 RN0700 limpo e dentro do prazo',
        focusParts: ['sump', 'oilfilter', 'oilpump'],
        safetyGate: 'diy',
        branches: [
          { label: 'Óleo baixo, vencido, escuro ou viscosidade errada', nextNodeId: 'oil-service-first' },
          { label: 'Óleo 5W-30 RN0700 no nível e dentro do prazo', nextNodeId: 'vvt-solenoid-check' },
        ],
      },
      'oil-service-first': {
        id: 'oil-service-first',
        kind: 'conclusion',
        prompt:
          'Os variadores de fase (duplo VVT) e o tensionador hidráulico da corrente do B4D HS dependem criticamente da pressão e viscosidade do óleo 5W-30 RN0700. Faça a troca completa de óleo e filtro refil (152095084R) antes de desmontar o sincronismo.',
        focusParts: ['sump', 'oilfilter', 'phaser'],
        safetyGate: 'caution',
        repairGuideId: 'oil-change',
      },
      'vvt-solenoid-check': {
        id: 'vvt-solenoid-check',
        kind: 'test',
        prompt:
          'Com a ignição desligada, desconecte o solenoide VVT (admissão para P0011, escape para P0014) e meça a resistência da bobina entre os dois pinos.',
        method: 'multimeter',
        expectedValue: 'Resistência da bobina do solenoide VVT: 6–12 Ω a 20 °C · Conector sem óleo',
        focusParts: ['sensor', 'connector', 'intakecam', 'exhaustcam'],
        safetyGate: 'caution',
        branches: [
          { label: 'Resistência fora de 6–12 Ω, circuito aberto ou óleo no conector', nextNodeId: 'vvt-solenoid-shop' },
          { label: 'Solenoide eletricamente OK, mas ruído metálico persiste', nextNodeId: 'timing-chain-phaser-shop' },
        ],
      },
      'vvt-solenoid-shop': {
        id: 'vvt-solenoid-shop',
        kind: 'conclusion',
        prompt:
          'Solenoide VVT com falha elétrica ou tela filtrante obstruída por borra impede o avanço correto do comando. Substitua o solenoide afetado e verifique a limpeza da galeria de óleo do cabeçote.',
        focusParts: ['sensor', 'intakecam', 'exhaustcam'],
        safetyGate: 'shop-only',
        safetyWarning:
          'A remoção do solenoide VVT exige limpeza rigorosa para evitar queda de detritos nas galerias de óleo do cabeçote e verificação de pressão de óleo com manômetro.',
      },
      'timing-chain-phaser-shop': {
        id: 'timing-chain-phaser-shop',
        kind: 'conclusion',
        prompt:
          'Ruído metálico persistente na partida a frio ou retorno de P0011/P0014 com óleo RN0700 e solenoide bons indica desgaste no variador de fase (phaser), tensionador hidráulico ou alongamento da corrente de distribuição.',
        focusParts: ['phaser', 'guide', 'chain', 'timingcover'],
        safetyGate: 'shop-only',
        safetyWarning:
          'RISCO DE EMPEÑAMENTO DE VÁLVULAS: o motor B4D 12V é de interferência. Se a corrente pular dentes, há dano severo ao cabeçote e pistões. Encaminhe à oficina com ferramentas de fasagem específicas do B4D.',
      },
    },
  },

  {
    id: 'steering-heavy-knock',
    symptom: 'Direção eletro-hidráulica dura de repente ou estalos no volante',
    aliases: [
      'direcao dura',
      'volante pesado',
      'direcao eletro hidraulica',
      'estalo no volante',
      'folga na direcao',
      'eletrobomba',
      'dexron iii',
    ],
    dtcCodes: ['C1606', 'U0131'],
    system: 'chassis',
    severity: 'attention',
    hypotheses: [
      {
        rank: 1,
        cause: 'Queda de tensão na bateria/alternador (< 13,5 V) desligando a eletrobomba por proteção',
        probability: 'high',
        partKind: 'battery',
      },
      {
        rank: 2,
        cause: 'Fusível de alta carga da eletrobomba aberto ou com mau contato',
        probability: 'medium',
        partKind: 'powerLines',
      },
      {
        rank: 3,
        cause: 'Nível baixo de fluido Dexron III (ATF) ou vazamento na caixa/mangueiras',
        probability: 'medium',
        partKind: 'steeringSystem',
      },
      {
        rank: 4,
        cause: 'Falha no módulo/eletrobomba ou folga na coluna/cruzeta plataforma B0',
        probability: 'medium',
        partKind: 'steeringSystem',
      },
    ],
    entryNodeId: 'steering-symptom-split',
    nodes: {
      'steering-symptom-split': {
        id: 'steering-symptom-split',
        kind: 'question',
        prompt:
          'Qual é o comportamento principal observado na direção eletro-hidráulica do Sandero?',
        method: 'physical',
        focusParts: ['steeringSystem'],
        safetyGate: 'diy',
        branches: [
          { label: 'Volante ficou duro / pesado de repente', nextNodeId: 'battery-alternator-voltage' },
          { label: 'Estalos ou folga ao esterçar / passar em piso irregular', nextNodeId: 'b0-column-knock-shop' },
        ],
      },
      'battery-alternator-voltage': {
        id: 'battery-alternator-voltage',
        kind: 'test',
        prompt:
          'A eletrobomba consome alta corrente e entra em modo de proteção se a tensão cair. Meça a tensão nos polos da bateria com o motor em marcha lenta e faróis baixos ligados.',
        method: 'multimeter',
        expectedValue: '13,5–14,5 V com motor em marcha lenta (nunca abaixo de 13,5 V)',
        focusParts: ['battery', 'alternator', 'steeringSystem'],
        safetyGate: 'diy',
        branches: [
          { label: 'Tensão abaixo de 13,5 V com motor ligado', nextNodeId: 'charging-system-fault' },
          { label: 'Tensão normal (13,5–14,5 V)', nextNodeId: 'high-load-fuse-check' },
        ],
      },
      'charging-system-fault': {
        id: 'charging-system-fault',
        kind: 'conclusion',
        prompt:
          'Queda de tensão no sistema de carga faz o módulo da direção eletro-hidráulica cortar a assistência. Teste a saúde da bateria, correia de acessórios, terminais de massa e regulador do alternador.',
        focusParts: ['battery', 'alternator', 'belt'],
        safetyGate: 'caution',
      },
      'high-load-fuse-check': {
        id: 'high-load-fuse-check',
        kind: 'test',
        prompt:
          'Inspecione visualmente o fusível de alta carga (70–80 A) da eletrobomba na caixa de fusíveis do cofre / terminal positivo da bateria em busca de filamento rompido ou zinabre.',
        method: 'visual',
        expectedValue: 'Fusível de alta carga íntegro, firme e sem sinais de aquecimento ou oxidação',
        focusParts: ['powerLines', 'battery', 'steeringSystem'],
        safetyGate: 'caution',
        branches: [
          { label: 'Fusível queimado, derretido ou terminal oxidado', nextNodeId: 'high-load-fuse-shop' },
          { label: 'Fusível íntegro', nextNodeId: 'dexron-level-check' },
        ],
      },
      'high-load-fuse-shop': {
        id: 'high-load-fuse-shop',
        kind: 'conclusion',
        prompt:
          'Fusível de alta carga aberto indica curto-circuito ou travamento interno da eletrobomba. Não faça ponte improvisada: encaminhe para inspeção da fiação de potência e consumo de corrente da bomba.',
        focusParts: ['powerLines', 'steeringSystem'],
        safetyGate: 'shop-only',
        safetyWarning:
          'Circuito de altíssima corrente (70–80 A) ligado direto à bateria. Risco de curto-circuito grave e incêndio se manipulado sem desconectar o polo negativo.',
      },
      'dexron-level-check': {
        id: 'dexron-level-check',
        kind: 'test',
        prompt:
          'Verifique o nível do fluido hidráulico Dexron III (ATF) no reservatório acoplado à eletrobomba e observe se há vazamento nas coifas da cremalheira.',
        method: 'visual',
        expectedValue: 'Nível de Dexron III entre MIN e MAX, fluido avermelhado e sem espuma',
        focusParts: ['steeringSystem', 'frontSuspension'],
        safetyGate: 'diy',
        branches: [
          { label: 'Nível baixo ou sinal de vazamento de fluido', nextNodeId: 'steering-leak-shop' },
          { label: 'Nível OK, mas eletrobomba não assiste', nextNodeId: 'ehps-module-shop' },
        ],
      },
      'steering-leak-shop': {
        id: 'steering-leak-shop',
        kind: 'conclusion',
        prompt:
          'Perda de fluido Dexron III provoca cavitação, ruído e endurecimento da direção. Repare o vazamento na caixa de direção ou mangueiras de alta pressão e faça a sangria do sistema.',
        focusParts: ['steeringSystem'],
        safetyGate: 'shop-only',
        safetyWarning:
          'Dirigir com o reservatório seco pode fundir a eletrobomba rapidamente e aumentar subitamente o esforço no volante em manobras de emergência.',
      },
      'ehps-module-shop': {
        id: 'ehps-module-shop',
        kind: 'conclusion',
        prompt:
          'Com tensão normal, fusível íntegro e fluido Dexron III no nível, a falha aponta para o conjunto eletrobomba/módulo eletrônico ou comunicação CAN. Exige diagnóstico em scanner Renault (CAN Clip) e bancada.',
        focusParts: ['steeringSystem', 'ecu'],
        safetyGate: 'shop-only',
        safetyWarning:
          'Sem assistência eletro-hidráulica o volante exige esforço muito maior em baixa velocidade. Evite dirigir até a avaliação em oficina.',
      },
      'b0-column-knock-shop': {
        id: 'b0-column-knock-shop',
        kind: 'conclusion',
        prompt:
          'Estalos no volante ao passar em piso irregular são um ponto conhecido da plataforma B0 (Sandero/Logan): verifique folga na cruzeta/coluna de direção, terminais axiais, pivôs das bandejas McPherson e buchas da barra estabilizadora.',
        focusParts: ['steeringSystem', 'frontSuspension'],
        safetyGate: 'shop-only',
        safetyWarning:
          'Folgas na coluna de direção ou nos terminais/pivôs comprometem diretamente o controle direcional e a segurança ativa. Inspecione em elevador com alinhamento posterior.',
      },
    },
  },

  {
    id: 'brakes-clutch-dot4',
    symptom: 'Freio esponjoso, chiado ao frear ou pedal de embreagem baixo (DOT 4 compartilhado)',
    aliases: [
      'freio esponjoso',
      'freio baixo',
      'chiado no freio',
      'embreagem baixa',
      'dot 4',
      'fluido de freio',
      'csc',
      'pastilha gasta',
    ],
    dtcCodes: ['C1001', 'C1100'],
    system: 'brakes',
    severity: 'stop-now',
    hypotheses: [
      {
        rank: 1,
        cause: 'Vazamento hidráulico DOT 4 nas linhas de freio ou no atuador CSC da embreagem',
        probability: 'high',
        partKind: 'brakeLines',
      },
      {
        rank: 2,
        cause: 'Pastilhas dianteiras gastas (discos 258 mm) derrubando o nível do reservatório',
        probability: 'high',
        partKind: 'frontBrakes',
      },
      {
        rank: 3,
        cause: 'Fluido DOT 4 contaminado por umidade (> 2 anos) fervendo sob frenagem',
        probability: 'medium',
        partKind: 'brakeBooster',
      },
      {
        rank: 4,
        cause: 'Ar no circuito hidráulico do atuador concêntrico da embreagem (CSC)',
        probability: 'medium',
        partKind: 'clutch',
      },
    ],
    entryNodeId: 'pressure-loss-triage',
    nodes: {
      'pressure-loss-triage': {
        id: 'pressure-loss-triage',
        kind: 'question',
        prompt:
          'VERIFICAÇÃO DE SEGURANÇA CRÍTICA: O pedal de freio afunda até o assoalho, perdeu firmeza subitamente ou a luz vermelha de freio acendeu no painel?',
        method: 'physical',
        focusParts: ['brakeBooster', 'brakeLines', 'absModule'],
        safetyGate: 'caution',
        branches: [
          { label: 'SIM — pedal afunda ou luz vermelha de freio acesa', nextNodeId: 'stop-now-hydraulic-loss' },
          { label: 'NÃO — freio esponjoso, chiado ou pedal de embreagem baixo', nextNodeId: 'dot4-reservoir-check' },
        ],
      },
      'stop-now-hydraulic-loss': {
        id: 'stop-now-hydraulic-loss',
        kind: 'conclusion',
        prompt:
          'PARE IMEDIATAMENTE. Perda de pressão hidráulica no circuito de freios impede a frenagem segura. Acione guincho até a oficina para inspecionar cilindro mestre, módulo ABS/EBD, flexíveis, pinças, cilindros traseiros e atuador CSC.',
        focusParts: ['brakeBooster', 'brakeLines', 'absModule', 'frontBrakes', 'rearBrakes'],
        safetyGate: 'shop-only',
        safetyWarning:
          'PERIGO IMINENTE (STOP-NOW): NUNCA dirija o veículo com perda de pressão no pedal de freio ou luz vermelha de nível/sistema de freio acesa. Risco grave de acidente.',
      },
      'dot4-reservoir-check': {
        id: 'dot4-reservoir-check',
        kind: 'test',
        prompt:
          'Inspecione o reservatório de fluido DOT 4 no cofre (compartilhado entre freios e embreagem hidráulica CSC). Verifique o nível, a cor do fluido e a data da última troca.',
        method: 'visual',
        expectedValue: 'Nível entre MIN e MAX · Fluido DOT 4 claro/âmbar e com menos de 2 anos de uso',
        focusParts: ['brakeBooster', 'clutch', 'brakeLines'],
        safetyGate: 'diy',
        branches: [
          { label: 'Nível abaixo do MIN ou sinal de vazamento nas rodas / sob o câmbio', nextNodeId: 'dot4-leak-shop' },
          { label: 'Nível OK, mas fluido escuro ou com mais de 2 anos', nextNodeId: 'dot4-flush-shop' },
          { label: 'Nível e fluido OK — há chiado metálico ao frear', nextNodeId: 'pads-visual-check' },
        ],
      },
      'dot4-leak-shop': {
        id: 'dot4-leak-shop',
        kind: 'conclusion',
        prompt:
          'Nível baixo de DOT 4 indica vazamento hidráulico (flexíveis, cilindros de roda traseiros de 203 mm ou atuador concêntrico CSC pingando na junção do câmbio JH3) ou desgaste extremo das pastilhas. Exige inspeção imediata em oficina.',
        focusParts: ['brakeLines', 'clutch', 'rearBrakes', 'frontBrakes'],
        safetyGate: 'shop-only',
        safetyWarning:
          'PARADA RECOMENDADA: não complete apenas o reservatório sem encontrar a causa da baixa. Se o nível continuar caindo, você pode perder freio e embreagem simultaneamente.',
      },
      'dot4-flush-shop': {
        id: 'dot4-flush-shop',
        kind: 'conclusion',
        prompt:
          'Fluido DOT 4 é higroscópico (absorve água). Após 2 anos, o ponto de ebulição cai e surgem bolhas de vapor, deixando o pedal esponjoso. Faça a troca completa e sangria dos 4 freios + circuito da embreagem CSC.',
        focusParts: ['brakeBooster', 'absModule', 'brakeLines', 'clutch'],
        safetyGate: 'shop-only',
        safetyWarning:
          'A sangria de veículos com ABS/EBD e atuador CSC exige equipamento adequado e fluido DOT 4 novo lacrado. Ar residual no circuito compromete a frenagem.',
      },
      'pads-visual-check': {
        id: 'pads-visual-check',
        kind: 'test',
        prompt:
          'Pela abertura da roda (ou com o carro apoiado em cavaletes), observe a espessura das pastilhas dianteiras (disco ventilado 258 mm) e se há sulcos profundos no disco.',
        method: 'visual',
        expectedValue: 'Material de atrito das pastilhas > 3 mm · Disco 258 mm liso e sem trincas',
        focusParts: ['frontBrakes', 'carWheels'],
        safetyGate: 'caution',
        branches: [
          { label: 'Pastilhas finas (≤ 3 mm) ou disco riscado', nextNodeId: 'replace-pads-shop' },
          { label: 'Pastilhas boas, mas pedal de embreagem continua baixo', nextNodeId: 'csc-bleed-shop' },
        ],
      },
      'replace-pads-shop': {
        id: 'replace-pads-shop',
        kind: 'conclusion',
        prompt:
          'Pastilhas dianteiras no limite de desgaste (e/ou lonas dos tambores traseiros de 203 mm). Substitua o jogo de pastilhas, meça a espessura mínima do disco de 258 mm e revise os pinos deslizantes da pinça flutuante.',
        focusParts: ['frontBrakes', 'rearBrakes'],
        safetyGate: 'shop-only',
        safetyWarning:
          'Freios são item primário de segurança. Após a troca das pastilhas, bombeie o pedal antes de movimentar o carro e faça o assentamento gradual nos primeiros 200 km.',
      },
      'csc-bleed-shop': {
        id: 'csc-bleed-shop',
        kind: 'conclusion',
        prompt:
          'Pedal de embreagem baixo com freios íntegros aponta para ar no circuito da embreagem, cilindro mestre do pedal ou desgaste no atuador hidráulico concêntrico (CSC) dentro da capa seca do câmbio JH3.',
        focusParts: ['clutch', 'transmission'],
        safetyGate: 'shop-only',
        safetyWarning:
          'A substituição do atuador CSC exige remoção do câmbio JH3 em elevador. Não force engates com o pedal sem curso para não danificar os sincronizadores.',
      },
    },
  },

  {
    id: 'vibration-jh3-shift',
    symptom: 'Trepidação forte na cabine ou dificuldade para engatar marchas (câmbio JH3)',
    aliases: [
      'trepidacao cabine',
      'motor vibrando',
      'marcha dura',
      'arranhando marcha',
      'cambio jh3',
      'trambulador',
      'coxim motor',
      'oleo cambio',
    ],
    dtcCodes: [],
    system: 'drivetrain',
    severity: 'attention',
    hypotheses: [
      {
        rank: 1,
        cause: 'Coxins do motor ou do câmbio (especialmente bieleta inferior/dogbone) rasgados',
        probability: 'high',
        partKind: 'fasteners',
      },
      {
        rank: 2,
        cause: 'Óleo do câmbio JH3 baixo (vazamento na coifa do semieixo) ou óleo GL-5 incorreto',
        probability: 'high',
        partKind: 'transmission',
      },
      {
        rank: 3,
        cause: 'Cabos seletores ou buchas do trambulador com folga/desregulados',
        probability: 'medium',
        partKind: 'gearShifter',
      },
      {
        rank: 4,
        cause: 'Desgaste do kit de embreagem (disco/platô) ou atuador hidráulico CSC',
        probability: 'medium',
        partKind: 'clutch',
      },
    ],
    entryNodeId: 'drivetrain-symptom-split',
    nodes: {
      'drivetrain-symptom-split': {
        id: 'drivetrain-symptom-split',
        kind: 'question',
        prompt:
          'Qual é o sintoma dominante percebido ao dirigir o Sandero 1.0 SCe?',
        method: 'physical',
        focusParts: ['transmission', 'gearShifter', 'clutch'],
        safetyGate: 'diy',
        branches: [
          { label: 'Trepidação forte na cabine/volante ou tranco ao acelerar', nextNodeId: 'mounts-inspection' },
          { label: 'Dificuldade, peso ou arranhão ao engatar marchas no JH3', nextNodeId: 'jh3-oil-inspection' },
        ],
      },
      'mounts-inspection': {
        id: 'mounts-inspection',
        kind: 'test',
        prompt:
          'Com o motor desligado e capô aberto, inspecione visualmente o coxim superior direito (lado distribuição), o coxim do câmbio (sob a bateria) e a bieleta inferior (dogbone) em busca de borracha rasgada ou contato metal-metal.',
        method: 'visual',
        expectedValue: 'Borracha dos coxins íntegra, sem rachaduras profundas, vazamento hidráulico ou folga excessiva',
        focusParts: ['fasteners', 'block', 'transmission'],
        safetyGate: 'diy',
        branches: [
          { label: 'Um ou mais coxins rasgados / cedidos', nextNodeId: 'replace-mounts-shop' },
          { label: 'Coxins íntegros — trepidação ocorre apenas ao soltar a embreagem', nextNodeId: 'clutch-csc-shop' },
        ],
      },
      'replace-mounts-shop': {
        id: 'replace-mounts-shop',
        kind: 'conclusion',
        prompt:
          'O motor 3 cilindros B4D transmite vibração elevada à carroceria quando os coxins (sobretudo o hidráulico superior e a bieleta inferior) perdem amortecimento. Substitua o coxim danificado com apoio adequado sob o cárter.',
        focusParts: ['fasteners', 'block', 'transmission'],
        safetyGate: 'shop-only',
        safetyWarning:
          'A troca de coxins exige calçar o motor/câmbio com segurança para evitar queda do conjunto motriz ou danos às mangueiras e semieixos.',
      },
      'jh3-oil-inspection': {
        id: 'jh3-oil-inspection',
        kind: 'test',
        prompt:
          'Verifique se há vazamento de óleo na coifa interna do semieixo esquerdo (ponto clássico do câmbio JH3) e confirme o lubrificante usado: o JH3 exige 75W-80 API GL-4 (óleo GL-5 é PROIBIDO pois ataca os sincronizadores de bronze).',
        method: 'visual',
        expectedValue: 'Coifas secas · Óleo 75W-80 API GL-4 (2,8 L) no nível do bujão lateral',
        focusParts: ['transmission', 'axle', 'synchro'],
        safetyGate: 'caution',
        branches: [
          { label: 'Há vazamento na coifa, nível baixo ou foi colocado óleo GL-5', nextNodeId: 'jh3-oil-service-shop' },
          { label: 'Sem vazamentos e óleo 75W-80 GL-4 confirmado', nextNodeId: 'shifter-cables-test' },
        ],
      },
      'jh3-oil-service-shop': {
        id: 'jh3-oil-service-shop',
        kind: 'conclusion',
        prompt:
          'Corrija o vazamento da coifa/retentor do semieixo e substitua totalmente o óleo do câmbio JH3 por 2,8 L de 75W-80 API GL-4 (como Elf Tranself NFJ / NFX). Nunca utilize API GL-5 nesta caixa.',
        focusParts: ['transmission', 'synchro', 'axle'],
        safetyGate: 'shop-only',
        safetyWarning:
          'Rodar com nível baixo ou óleo GL-5 destrói rapidamente os anéis sincronizadores de bronze e rolamentos do JH3. Serviço sob o carro exige elevador ou cavaletes certificados.',
      },
      'shifter-cables-test': {
        id: 'shifter-cables-test',
        kind: 'test',
        prompt:
          'Com o motor DESLIGADO e o freio de estacionamento puxado, teste o engate de todas as 5 marchas e da ré, observando folgas na alavanca ou travamento nos cabos do trambulador.',
        method: 'physical',
        expectedValue: 'Engates suaves e definidos com motor desligado; curso firme da alavanca sem folga excessiva',
        focusParts: ['gearShifter', 'transmission'],
        safetyGate: 'diy',
        branches: [
          { label: 'Engate ruim/folgado mesmo com motor desligado', nextNodeId: 'shifter-adjust-shop' },
          { label: 'Engata bem desligado, mas arranha ou endurece com motor ligado', nextNodeId: 'clutch-csc-shop' },
        ],
      },
      'shifter-adjust-shop': {
        id: 'shifter-adjust-shop',
        kind: 'conclusion',
        prompt:
          'Dificuldade de engate mesmo com o motor parado indica folga nas buchas da alavanca, cabos seletores esticados/ressecados ou torre do trambulador desregulada no topo do câmbio JH3.',
        focusParts: ['gearShifter', 'transmission'],
        safetyGate: 'shop-only',
        safetyWarning:
          'A regulagem dos cabos seletores exige travamento em neutro na torre do trambulador; ajuste incorreto pode impedir o engate da ré ou 5ª marcha.',
      },
      'clutch-csc-shop': {
        id: 'clutch-csc-shop',
        kind: 'conclusion',
        prompt:
          'Se as marchas engatam bem com o motor desligado mas arranham com ele ligado (ou o carro trepida ao sair), a embreagem não está desacoplando por completo. Exige revisão do kit de embreagem (disco/platô) e do atuador hidráulico CSC.',
        focusParts: ['clutch', 'flywheel', 'transmission'],
        safetyGate: 'shop-only',
        safetyWarning:
          'A troca do kit de embreagem e do atuador CSC exige remoção do câmbio JH3 em elevador, além de sangria do fluido DOT 4 ao final.',
      },
    },
  },
]
