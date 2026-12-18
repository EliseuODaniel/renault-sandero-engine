import type { RepairGuide } from '../schema'

export const repairGuidesP2: readonly RepairGuide[] = [
  {
    id: 'spark-plugs',
    title: 'Inspeção e troca das 3 velas de ignição (+ checagem de óleo nos poços)',
    system: 'electrical',
    difficulty: 'medium',
    estimatedMinutes: 30,
    safetyGate: 'caution',
    safetyBanner:
      'Faça o serviço SOMENTE com o motor completamente frio — o cabeçote do B4D é de alumínio e remover ou apertar velas com o motor quente pode espanar a rosca. Desligue a ignição antes de soltar as bobinas.',
    tools: [
      'Chave de vela magnética ou com borracha retentora (14 mm longa / parede fina)',
      'Torquímetro calibrado (faixa 10–40 Nm)',
      'Chave soquete 8 mm ou 10 mm com extensão (parafusos das bobinas)',
      'Calibre de lâminas (para conferir gap de 0,9 mm)',
      'Lanterna e pano limpo que não solta fiapos',
    ],
    partsAndFluids: [
      {
        label: 'Jogo com 3 velas de ignição',
        spec: 'Folga (gap) 0,9 mm · Rosca longa M12',
        oem: '224019915R (NGK LZKAR7A-D)',
      },
    ],
    torques: [
      { fastener: 'Velas de ignição no cabeçote de alumínio', value: '23,5–24 Nm' },
      { fastener: 'Parafusos de fixação das bobinas individuais', value: '8–10 Nm' },
    ],
    steps: [
      {
        title: '1. Garantir motor frio e limpar a área superior',
        instruction:
          'Desligue a ignição, retire a chave e aguarde o motor esfriar por completo. Passe um pano seco ao redor das 3 bobinas individuais na tampa de válvulas para evitar que poeira caia nos poços.',
        partKinds: ['cover', 'coil'],
      },
      {
        title: '2. Desconectar e remover as 3 bobinas individuais',
        instruction:
          'Solte a trava dos conectores elétricos das bobinas com cuidado (sem puxar pelos fios), remova o parafuso de fixação de cada bobina e puxe-as verticalmente para cima, mantendo a ordem dos cilindros 1, 2 e 3.',
        partKinds: ['coil', 'connector'],
        caution: 'Inspecione a ponta de borracha das bobinas: rachaduras ou marcas brancas indicam fuga de centelha.',
      },
      {
        title: '3. Checar presença de óleo nos poços das velas',
        instruction:
          'Ilumine o fundo dos 3 poços com a lanterna ANTES de soltar as velas. Se houver óleo acumulado, seque totalmente antes de remover a vela e programe a troca da vedação da tampa de válvulas.',
        partKinds: ['cover', 'plug', 'head'],
        caution: 'Óleo nos poços causa falhas de ignição (P030x) e danifica o isolamento das bobinas.',
      },
      {
        title: '4. Remover as velas antigas e analisar a queima',
        instruction:
          'Com a chave de vela de parede fina alinhada verticalmente, solte e retire as 3 velas. Verifique a ponta: cinza-claro/marrom indica queima normal; fuligem preta sugere mistura rica; óleo indica problema de vedação.',
        partKinds: ['plug', 'chamber'],
      },
      {
        title: '5. Conferir o gap (0,9 mm) e instalar as velas novas à mão',
        instruction:
          'Confira o gap de 0,9 mm nas velas novas (224019915R / NGK LZKAR7A-D). Desça cada vela com a chave e rosqueie PRIMEIRO à mão até encostar na arruela de vedação — nunca force com catraca no início da rosca.',
        partKinds: ['plug', 'head'],
        caution: 'Se sentir resistência nas primeiras voltas, volte e realinhe para não danificar a rosca de alumínio.',
      },
      {
        title: '6. Aplicar torque final (23,5–24 Nm) e remontar as bobinas',
        instruction:
          'Aplique 23,5–24 Nm com torquímetro em cada vela. Reinstale as 3 bobinas individuais, aperte seus parafusos (8–10 Nm) e encaixe os conectores até ouvir o clique da trava.',
        partKinds: ['plug', 'coil', 'connector'],
      },
    ],
    postCheck: [
      'Dê partida no motor e verifique se a marcha lenta está estável e sem falhas (P0300–P0303).',
      'Confirme que a luz de injeção permanece apagada após aquecer o motor.',
      'Verifique se os 3 conectores das bobinas estão travados firmemente.',
    ],
  },

  {
    id: 'oil-change',
    title: 'Troca de óleo do motor 5W-30 RN0700 e filtro refil',
    system: 'lubrication',
    difficulty: 'medium',
    estimatedMinutes: 40,
    safetyGate: 'caution',
    safetyBanner:
      'OBRIGATÓRIO usar cavaletes de segurança certificados em piso plano e firme — NUNCA entrar sob o carro apoiado apenas no macaco! Aguarde o motor esfriar parcialmente (óleo morno, nunca fervente) para evitar queimaduras.',
    tools: [
      'Par de cavaletes automotivos certificados + calços de roda',
      'Macaco hidráulico para elevação inicial',
      'Chave quadrada 8 mm (bujão do cárter Renault)',
      'Soquete / chave para a tampa do alojamento do filtro de óleo refil',
      'Torquímetro (faixa 15–40 Nm)',
      'Bandeja coletora de óleo (mínimo 5 L) e funil limpo',
      'Luvas nitrílicas e panos limpos',
    ],
    partsAndFluids: [
      {
        label: 'Óleo lubrificante sintético 5W-30',
        spec: 'Norma Renault RN0700 · Capacidade 3,3–3,5 L (com filtro)',
      },
      {
        label: 'Filtro de óleo tipo refil/cartucho + O-ring',
        spec: 'Elemento de papel plissado + anel de vedação novo',
        oem: '152095084R',
      },
      {
        label: 'Arruela de vedação do bujão do cárter',
        spec: 'Substituir a cada troca para evitar gotejamento',
      },
    ],
    torques: [
      { fastener: 'Bujão de drenagem do cárter', value: '20–25 Nm' },
      { fastener: 'Tampa plástica do alojamento do filtro refil', value: '25 Nm' },
    ],
    steps: [
      {
        title: '1. Posicionar o carro em piso plano e apoiar em cavaletes',
        instruction:
          'Estacione em piso plano, engate a 1ª marcha, puxe o freio de estacionamento e calce as rodas traseiras. Eleve a dianteira com o macaco e apoie firmemente nos cavaletes nos pontos reforçados da longarina.',
        partKinds: ['carBody', 'sump'],
        caution: 'Balance levemente o carro antes de entrar embaixo. NUNCA trabalhe sob o veículo apoiado só no macaco.',
      },
      {
        title: '2. Drenar o óleo usado do cárter',
        instruction:
          'Abra a tampa de abastecimento de óleo no topo do motor para facilitar o escoamento. Posicione a bandeja coletora sob o cárter, solte o bujão com chave quadrada de 8 mm e deixe escorrer por 10 minutos.',
        partKinds: ['sump', 'cover'],
        caution: 'Óleo morno escoa melhor, mas óleo recém-desligado pode causar queimaduras graves.',
      },
      {
        title: '3. Substituir o filtro refil (152095084R) e o anel O-ring',
        instruction:
          'Solte a tampa do alojamento do filtro de óleo, retire o refil usado e remova o anel O-ring velho da tampa. Lubrifique o O-ring novo com óleo limpo, encaixe o refil 152095084R e aperte a tampa com 25 Nm.',
        partKinds: ['oilfilter', 'oilcooler'],
        caution: 'Nunca reutilize o O-ring antigo — ele resseca e gera vazamento sob pressão.',
      },
      {
        title: '4. Reinstalar o bujão do cárter com arruela nova',
        instruction:
          'Limpe a região do dreno no cárter, coloque a arruela de vedação nova no bujão, rosqueie à mão e aperte com torquímetro em 20–25 Nm.',
        partKinds: ['sump'],
      },
      {
        title: '5. Abastecer com 3,3–3,5 L de óleo 5W-30 RN0700',
        instruction:
          'Baixe o carro ao piso plano. Use um funil limpo para abastecer inicialmente 3,3 L de óleo sintético 5W-30 norma RN0700 e feche a tampa de abastecimento.',
        partKinds: ['cover', 'sump', 'oilpump'],
      },
      {
        title: '6. Pressurizar o sistema e conferir nível na vareta',
        instruction:
          'Dê partida e deixe em marcha lenta por 30 segundos observando a luz de pressão de óleo apagar em ~2 segundos. Desligue, aguarde 5 minutos e complete até próximo da marca MAX na vareta (total 3,3–3,5 L) sem ultrapassar o limite.',
        partKinds: ['sump', 'oilpump', 'oilfilter'],
      },
    ],
    postCheck: [
      'Inspecione o bujão do cárter e a tampa do filtro de óleo com o motor funcionando: zero gotejamento.',
      'Confirme o nível final na vareta entre o meio e a marca MAX (nunca acima de MAX).',
      'Descarte o óleo usado e o filtro em posto de coleta autorizado — nunca no esgoto ou lixo comum.',
    ],
  },
]
