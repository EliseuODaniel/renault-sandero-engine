import type { RepairGuide } from '../schema'

export const repairGuidesP1: readonly RepairGuide[] = [
  {
    id: 'air-filter',
    title: 'Troca do filtro de ar do motor (1.0 SCe B4D)',
    system: 'intake',
    difficulty: 'easy',
    estimatedMinutes: 5,
    safetyGate: 'diy',
    safetyBanner: 'Realize o procedimento com o motor desligado e frio. Nunca dê partida no motor sem o filtro instalado para evitar entrada de poeira no corpo de borboleta.',
    tools: [
      'Chave Torx T20 ou chave Philips (conforme fixação da tampa da caixa)',
      'Pano limpo seco ou aspirador de pó',
    ],
    partsAndFluids: [
      {
        label: 'Elemento filtrante de ar do motor',
        spec: 'MANN C 27 030/1 (ou equivalente para Sandero 1.0 SCe 12V 3 cil.)',
        oem: '165467674R',
      },
    ],
    torques: [
      { fastener: 'Parafusos/travas da tampa da caixa do filtro', value: 'Aperto firme manual sem espanar o polímero' },
    ],
    steps: [
      {
        title: 'Localize a caixa do filtro de ar',
        instruction: 'Com o capô aberto e travado na vareta, localize a caixa plástica preta de admissão de ar conectada ao duto dianteiro e ao corpo de borboleta.',
        partKinds: ['airbox', 'airduct'],
      },
      {
        title: 'Solte as travas/parafusos da tampa',
        instruction: 'Destrave os grampos metálicos ou solte os parafusos da tampa superior da caixa do filtro. Não é necessário desconectar sensores se houver folga suficiente para abrir a tampa.',
        partKinds: ['airbox'],
      },
      {
        title: 'Remova o elemento antigo e limpe o alojamento',
        instruction: 'Retire o filtro usado observando o lado da vedação. Passe um pano limpo no fundo da caixa para remover folhas e poeira antes de colocar o filtro novo.',
        partKinds: ['airfilter', 'airbox'],
        caution: 'Evite empurrar sujeira para dentro do duto de ar limpo que vai ao corpo de borboleta.',
      },
      {
        title: 'Instale o filtro novo e feche a caixa',
        instruction: 'Assente o filtro novo MANN C 27 030/1 perfeitamente na moldura, garantindo que a borda de borracha vede todo o perímetro. Feche a tampa e trave todos os grampos/parafusos.',
        partKinds: ['airfilter', 'airbox'],
      },
    ],
    postCheck: [
      'Confirme se a tampa da caixa está alinhada e sem frestas em toda a volta.',
      'Verifique se o duto de ar limpo continua bem encaixado no corpo de borboleta.',
      'Ligue o motor por 10 segundos e verifique se não há ruído anormal de sucção.',
    ],
  },
  {
    id: 'cabin-filter',
    title: 'Troca do filtro de cabine (ar-condicionado)',
    system: 'exterior',
    difficulty: 'easy',
    estimatedMinutes: 10,
    safetyGate: 'diy',
    safetyBanner: 'Desligue a ignição e o ventilador interno antes de remover o filtro de cabine para evitar que folhas caiam na turbina do soprador.',
    tools: [
      'Lanterna de celular',
      'Pano úmido para limpeza da tampa de acesso',
    ],
    partsAndFluids: [
      {
        label: 'Filtro de cabine (pólen / carvão ativado)',
        spec: 'Aplicação Renault Sandero II (X52) 2014–2020 (ex.: MANN CU 22 011 / CUK 22 011)',
        oem: '272773016R',
      },
    ],
    torques: [
      { fastener: 'Tampa de encaixe da caixa evaporadora', value: 'Encaixe sob pressão com clique audível' },
    ],
    steps: [
      {
        title: 'Acesse a região abaixo do porta-luvas',
        instruction: 'Abra a porta do passageiro dianteiro, recue o banco ao máximo e olhe à esquerda do espaço para os pés (junto ao console central).',
        partKinds: ['carInterior'],
      },
      {
        title: 'Remova a tampa vertical do alojamento',
        instruction: 'Pressione a trava inferior/superior da tampa retangular estreita na lateral da caixa de ventilação e puxe-a para fora.',
        partKinds: ['carInterior'],
      },
      {
        title: 'Puxe o filtro antigo com cuidado',
        instruction: 'Segure a aba do filtro de cabine e puxe-o devagar (ele pode dobrar levemente para passar pelo espaço estreito do Sandero II). Observe a seta "AIR FLOW" antes de descartar.',
        partKinds: ['carInterior'],
        caution: 'Puxe com suavidade para não derrubar poeira acumulada no carpete.',
      },
      {
        title: 'Insira o filtro novo respeitando o sentido do fluxo',
        instruction: 'Comprima levemente o filtro novo para encaixá-lo na abertura, mantendo a seta "AIR FLOW" apontada para a traseira do carro (direção da cabine). Deixe-o expandir lá dentro e recoloque a tampa até ouvir o clique.',
        partKinds: ['carInterior'],
      },
    ],
    postCheck: [
      'Ligue a ventilação nas velocidades 1 a 4 e confirme fluxo forte e sem vazamento de ar pela tampa lateral.',
      'Verifique se o odor de mofo reduziu (em caso de odor persistente, considere higienização do evaporador).',
    ],
  },
  {
    id: 'washer-pump',
    title: 'Diagnóstico e troca da bomba bidirecional do lavador',
    system: 'washer',
    difficulty: 'medium',
    estimatedMinutes: 20,
    safetyGate: 'caution',
    safetyBanner: 'Desligue a ignição antes de mexer no conector elétrico. Tenha um balde ou bandeja sob o para-lama direito, pois a água do reservatório escoa ao puxar a bomba.',
    tools: [
      'Chave de fenda pequena ou espátula plástica (para destravar a churrasqueira)',
      'Multímetro DC (para confirmar 12 V no conector)',
      'Bandeja ou balde para recolher a água do reservatório',
    ],
    partsAndFluids: [
      {
        label: 'Bomba bidirecional do lavador (2 saídas)',
        spec: '12 V com válvula desviadora interna (saída branca = dianteiro, preta = traseiro)',
        oem: '289200004R',
      },
      {
        label: 'Água limpa + aditivo limpa para-brisa',
        spec: 'Aproximadamente 3 L',
      },
    ],
    torques: [
      { fastener: 'Encaixe da bomba no anel de borracha do reservatório', value: 'Encaixe firme sob pressão (sem parafusos)' },
    ],
    steps: [
      {
        title: 'Confirme o fusível F17 / F25 antes de desmontar',
        instruction: 'Na caixa interna de fusíveis (lateral esquerda do painel), confira o fusível de 15 A do lavador (F17 ou F25 conforme lote — confirme o pictograma no verso da tampa).',
        partKinds: ['washerFuse'],
      },
      {
        title: 'Acesse o reservatório sob a churrasqueira (lado direito)',
        instruction: 'Com o capô aberto, levante cuidadosamente a extremidade direita da grade plástica da churrasqueira (lado do passageiro) para visualizar a bomba encaixada na lateral do reservatório de 3 L.',
        partKinds: ['washerTank', 'washerPump'],
        caution: 'Cuidado ao erguer a churrasqueira para não trincar o plástico ressecado pelo sol nem encostar na borda do para-brisa.',
      },
      {
        title: 'Teste 12 V no conector elétrico da bomba',
        instruction: 'Desconecte o plugue de 2 pinos da bomba. Com um multímetro nas pontas do chicote, peça a alguém para acionar o esguicho dianteiro e depois o traseiro: deve aparecer ~12 V em uma polaridade e ~-12 V na outra.',
        partKinds: ['washerPump', 'connector'],
      },
      {
        title: 'Troque a bomba e reconecte as mangueiras corretamente',
        instruction: 'Solte as duas mangueiras marcando qual vai na saída branca (para-brisa) e qual vai na saída preta (vidro traseiro). Puxe a bomba antiga para cima do anel de borracha, inspecione a borracha de vedação e encaixe a bomba nova firmemente até o batente.',
        partKinds: ['washerPump', 'washerLines', 'washerTank'],
      },
    ],
    postCheck: [
      'Complete o reservatório com água e aditivo próprio e observe se não pinga pela borracha da bomba.',
      'Teste o esguicho dianteiro e o traseiro separadamente para confirmar que as mangueiras não ficaram invertidas.',
      'Reencaixe a churrasqueira com firmeza.',
    ],
  },
  {
    id: 'battery-obd',
    title: 'Teste de bateria e alternador com multímetro + leitura OBD-II',
    system: 'electrical',
    difficulty: 'easy',
    estimatedMinutes: 10,
    safetyGate: 'diy',
    safetyBanner: 'Não encoste ferramentas metálicas simultaneamente nos polos positivo (+) e negativo (-) da bateria. Mantenha mãos e cabos longe da correia e ventoinha com o motor ligado.',
    tools: [
      'Multímetro digital na escala DCV (20 V)',
      'Scanner OBD-II ELM327 Bluetooth/Wi-Fi ou leitor portátil (opcional)',
    ],
    partsAndFluids: [
      {
        label: 'Bateria 12 V (referência caso precise substituir)',
        spec: '12 V · 45 Ah a 50 Ah (caixa baixa/padrão Renault Sandero 1.0 SCe)',
      },
    ],
    torques: [
      { fastener: 'Porcas dos terminais da bateria (caso reapertadas)', value: 'Aperto firme moderado sem deformar o borne de chumbo' },
    ],
    steps: [
      {
        title: 'Meça a tensão da bateria em repouso',
        instruction: 'Com o carro desligado há pelo menos 30 minutos, coloque a ponta vermelha do multímetro no polo positivo (+) e a preta no negativo (-). Uma bateria saudável marca entre 12,4 V e 12,7 V; abaixo de 12,2 V está descarregada.',
        partKinds: ['battery'],
      },
      {
        title: 'Observe a queda de tensão durante a partida',
        instruction: 'Com o multímetro conectado nos polos, peça a alguém para dar partida. A tensão não deve cair abaixo de ~9,6 V durante o giro do arranque — quedas abaixo disso indicam bateria sulfatada/fraca.',
        partKinds: ['battery', 'starter'],
      },
      {
        title: 'Meça a recarga do alternador com o motor ligado',
        instruction: 'Com o motor em marcha lenta e faróis baixos ligados, meça novamente os polos da bateria. O alternador deve manter a tensão estável entre 13,8 V e 14,4 V.',
        partKinds: ['alternator', 'battery'],
        caution: 'Tensão acima de 14,8 V indica sobrecarga do regulador de tensão; abaixo de 13,2 V indica falha de carga.',
      },
      {
        title: 'Conecte o scanner na porta OBD-II da cabine',
        instruction: 'Com a ignição desligada, localize a porta OBD-II de 16 pinos dentro do porta-luvas (ou abaixo do painel no lado do motorista/passageiro, conforme versão do Sandero II 2018), plugue o scanner, gire a chave para o 1º estágio e leia os códigos DTC armazenados.',
        partKinds: ['ecu', 'carInterior'],
      },
    ],
    postCheck: [
      'Anote todos os códigos DTC (ex.: P0301, P0420) antes de apagar qualquer memória de falhas.',
      'Retire o scanner OBD-II se não for ficar monitorando em tempo real (alguns adaptadores drenam bateria com o carro parado).',
      'Recoloque a capa plástica vermelha sobre o polo positivo (+) da bateria.',
    ],
  },
]
