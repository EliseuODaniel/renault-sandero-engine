type Details = readonly [name: string, english: string, material: string, role: string]
export const descriptions = {
  block: ['Bloco', 'Cylinder block', 'Alumínio fundido', 'Sustenta os cilindros e os mancais. A água circula pela camisa de arrefecimento em torno dos cilindros.'],
  liner: ['Cilindro', 'Cylinder liner', 'Revestimento do cilindro (representação)', 'Guia o pistão no bloco e oferece uma superfície para a vedação dos anéis. A camada visível representa o interior do cilindro.'],
  piston: ['Pistão', 'Piston', 'Liga de alumínio', 'Recebe a pressão dos gases e a transmite à biela. O diâmetro nominal modelado do pistão HS é 70,94 mm para um cilindro nominal de 71 mm.'],
  rings: ['Anéis do pistão', 'Piston ring pack', 'Aço / ferro fundido', 'Os dois anéis superiores vedam os gases. O conjunto inferior controla o filme de óleo no cilindro.'],
  pin: ['Pino do pistão', 'Wrist pin', 'Aço', 'Forma a articulação entre os apoios do pistão e o pé da biela. A referência de reposição tem 18 mm de diâmetro e 48 mm de comprimento.'],
  rod: ['Biela', 'Connecting rod', 'Aço forjado', 'Une o pino do pistão ao moente excêntrico. A capa do olhal maior é separada por fratura na fabricação; os centros dos olhais permanecem à mesma distância.'],
  crank: ['Virabrequim', 'Crankshaft', 'Aço forjado', 'Transforma o movimento alternado em rotação. As três manivelas estão espaçadas geometricamente em 120°.'],
  bearings: ['Mancais e bronzinas', 'Main bearings', 'Casquilhos metálicos', 'Apoiam os colos do virabrequim sobre um filme de óleo pressurizado.'],
  bedplate: ['Pré-cárter', 'Lower crankcase', 'Alumínio', 'Fecha a parte inferior do bloco e apoia o conjunto antes da fixação do cárter.'],
  sump: ['Cárter', 'Oil pan', 'Alumínio fundido', 'Recolhe o óleo que retorna ao fundo do bloco e alimenta a sucção da bomba.'],
  flywheel: ['Volante do motor', 'Flywheel', 'Metal ferroso', 'Sua inércia suaviza a rotação entre combustões. Fica do lado oposto à corrente.'],
  oilpump: ['Bomba de óleo', 'Oil pump', 'Alumínio e aço (representação)', 'Pressuriza o óleo para os mancais e o cabeçote. A bomba do HS fica na tampa de distribuição e tem vazão variável com regulação termostática.'],
  oilregulator: ['Regulador da bomba de óleo', 'Oil-pump thermostatic regulator', 'Metal (representação)', 'A válvula termostática participa da variação de pressão e vazão do B4D HS. A forma e a atuação interna estão simplificadas.'],
  oilcooler: ['Trocador de calor do óleo', 'Oil-to-coolant heat exchanger', 'Metal (representação)', 'Acopla os circuitos de lubrificação e arrefecimento para transferir calor entre o óleo e o líquido de arrefecimento.'],
  oilfilter: ['Filtro de óleo', 'Oil filter', 'Carcaça metálica', 'Retém partículas do óleo que circula pelo motor.'],
  head: ['Cabeçote', 'Cylinder head', 'Alumínio fundido', 'Abriga os dutos, as válvulas e os dois comandos. Veda a parte superior do bloco pela junta.'],
  cover: ['Tampa de válvulas', 'Valve cover', 'Polímero (representação)', 'Fecha o cabeçote, protege os comandos e recebe as bobinas.'],
  intakecam: ['Comando de admissão', 'Intake camshaft', 'Metal ferroso', 'Aciona seis válvulas de admissão e gira uma vez a cada duas voltas do virabrequim.'],
  exhaustcam: ['Comando de escape', 'Exhaust camshaft', 'Metal ferroso', 'Aciona seis válvulas de escape. Seu variador desloca a fase em relação à corrente.'],
  lobe: ['Ressalto', 'Cam lobe', 'Metal ferroso', 'O perfil excêntrico transforma rotação em abertura progressiva da válvula correspondente.'],
  intake: ['Válvula de admissão', 'Intake valve', 'Aço (representação)', 'Abre a passagem da mistura do duto para a câmara. Há duas por cilindro.'],
  exhaust: ['Válvula de escape', 'Exhaust valve', 'Aço resistente ao calor', 'Controla a saída dos gases queimados. Há duas por cilindro.'],
  tappet: ['Tucho de válvula', 'Valve tappet', 'Aço (representação)', 'Recebe a ação do ressalto e transmite o levantamento à haste da válvula. O modelo alinha o tucho com a haste.'],
  spring: ['Mola e sede', 'Valve spring and seat', 'Aço', 'A mola fecha a válvula quando o ressalto libera o acionamento. A sede veda a passagem.'],
  plug: ['Vela', 'Spark plug', 'Cerâmica e aço', 'A centelha inflama a mistura perto do ponto morto superior de compressão.'],
  coil: ['Bobina', 'Ignition coil', 'Polímero e cobre', 'Eleva a tensão para a centelha da vela correspondente.'],
  chamber: ['Câmara de combustão', 'Combustion chamber', 'Alumínio / volume de gases', 'O volume livre acima do pistão diminui durante a compressão. A taxa de compressão nominal é 12:1.'],
  chain: ['Corrente de sincronismo', 'Timing chain', 'Aço', 'Liga a engrenagem do virabrequim às duas rodas dentadas dos comandos.'],
  sprocket: ['Engrenagem', 'Timing sprocket', 'Aço', 'Os comandos recebem metade da velocidade angular do virabrequim pela relação de dentes.'],
  phaser: ['Variador de fase', 'Cam phaser', 'Aço e alumínio', 'O acionamento hidráulico altera o ângulo do comando em relação à roda dentada.'],
  chainjet: ['Jato de óleo da corrente', 'Timing-chain oil jet', 'Metal (representação)', 'Direciona óleo do bloco para os elos da corrente de distribuição.'],
  guide: ['Guia e tensionador', 'Chain guide and tensioner', 'Polímero e aço', 'Conduz a corrente e compensa a folga no ramo de retorno.'],
  timingcover: ['Tampa da distribuição', 'Timing cover', 'Alumínio fundido', 'Protege o sincronismo e contém a bomba de óleo e os acionamentos dos variadores.'],
  manifold: ['Coletor de admissão', 'Intake manifold', 'Polímero técnico', 'Distribui o ar entre os três dutos, a partir do corpo de borboleta.'],
  exhaustmanifold: ['Coletor de escape integrado', 'Integrated exhaust manifold', 'Alumínio do cabeçote', 'Os gases dos três cilindros convergem em dutos do cabeçote do B4D HS e saem por uma flange comum.'],
  catalyst: ['Catalisador', 'Catalytic converter', 'Carcaça metálica', 'Recebe gases pela flange comum do cabeçote. Em temperatura de trabalho, reduz poluentes antes do restante do escapamento.'],
  throttle: ['Corpo de borboleta', 'Throttle body', 'Alumínio e polímero', 'A válvula borboleta regula o ar na entrada do coletor.'],
  rail: ['Flauta de combustível', 'Fuel rail', 'Metal (representação)', 'Distribui combustível sob pressão aos três injetores.'],
  injector: ['Injetor', 'Port fuel injector', 'Aço e polímero', 'Pulveriza combustível no duto de admissão de seu cilindro, antes da válvula.'],
  alternator: ['Alternador', 'Alternator', 'Alumínio, aço e cobre', 'A correia gira seu rotor para alimentar o sistema elétrico e carregar a bateria.'],
  belt: ['Correia de acessórios', 'Accessory drive belt', 'Borracha reforçada', 'Transmite rotação da polia do virabrequim aos acessórios.'],
  pulley: ['Polia', 'Accessory pulley', 'Metal', 'Guia a correia de acessórios e transmite a rotação.'],
  water: ['Bomba de água', 'Coolant pump', 'Alumínio e aço', 'Faz circular o líquido pelas passagens do bloco e cabeçote.'],
  hoses: ['Mangueiras', 'Coolant hoses', 'Borracha reforçada', 'Conduzem o líquido entre o motor e o circuito de arrefecimento.'],
  sensor: ['Sensores', 'Engine sensors', 'Metal e polímero', 'Enviam sinais de fase, rotação e temperatura à unidade de controle.'],
  connector: ['Conectores elétricos', 'Electrical connectors', 'Polímero', 'Ligam bobinas, injetores e sensores ao chicote.'],
  fasteners: ['Parafusos e suportes', 'Fasteners and brackets', 'Aço', 'Prendem tampas e acessórios e distribuem os esforços da montagem.'],
  gasket: ['Junta do cabeçote', 'Head gasket', 'Lâminas metálicas (representação)', 'Veda gases, líquido de arrefecimento e óleo na interface entre bloco e cabeçote.'],
  radiator: ['Radiador', 'Engine coolant radiator', 'Núcleo de alumínio e caixas plásticas', 'Entrega ao ar o calor do líquido que vem do motor. O líquido resfriado retorna à bomba de água.'],
  fan: ['Eletroventilador', 'Electric radiator fan', 'Polímero e motor elétrico', 'Força a passagem de ar pelo radiador quando necessário, mesmo com o carro parado. O acionamento depende da temperatura e da estratégia de controle.'],
  thermostat: ['Válvula termostática', 'Coolant thermostat', 'Carcaça plástica e válvula metálica', 'Abre progressivamente a passagem ao radiador quando o motor aquece. A referência MTE para o Sandero B4D começa a abrir a 89 °C.'],
  expansionTank: ['Reservatório de expansão', 'Coolant expansion tank', 'Polímero translúcido', 'Absorve a dilatação do líquido e permite verificar seu nível. A tampa ajuda a controlar a pressão do circuito.'],
  coolantLines: ['Mangueiras do radiador', 'Radiator hoses', 'Borracha reforçada e abraçadeiras', 'Ligam a parte quente do motor à entrada do radiador, a saída à bomba e o reservatório ao circuito.'],
  airbox: ['Caixa do filtro de ar', 'Air filter housing', 'Polímero moldado', 'Recebe o ar captado na dianteira e aloja o elemento filtrante. Separa a entrada de ar bruto da saída limpa.'],
  airfilter: ['Elemento filtrante de ar', 'Engine air filter', 'Papel plissado e moldura de vedação', 'Retém poeira e partículas antes que o ar chegue à borboleta. A referência MANN C 27 030/1 lista o 1.0 SCe de três cilindros.'],
  airduct: ['Dutos de admissão', 'Air intake ducts', 'Polímero e borracha', 'Conduzem ar da tomada dianteira à caixa e, depois do filtro, até o corpo de borboleta.'],
  fuelTank: ['Tanque de combustível', 'Fuel tank', 'Polímero moldado', 'Armazena cerca de 50 L de gasolina ou etanol. Fica sob o piso, na região traseira.'],
  fuelPump: ['Módulo da bomba de combustível', 'In-tank fuel pump module', 'Polímero, metal e motor elétrico', 'A bomba imersa pressuriza a alimentação até a flauta. O módulo também abriga a boia do indicador de nível.'],
  fuelFilter: ['Filtro de combustível', 'In-line fuel filter', 'Carcaça e elemento filtrante', 'Retém partículas na linha entre a bomba e a flauta. A MAHLE relaciona o KL583 ao Sandero 1.0 12V Flex a partir de 2017.'],
  fuelLine: ['Linha de alimentação', 'Fuel feed line', 'Tubulação e engates', 'Leva o combustível do tanque ao filtro e aos três injetores pela flauta.'],
  coldStart: ['Reservatório de partida a frio', 'Cold-start gasoline reservoir', 'Polímero translúcido e tampa vermelha', 'O reservatório auxiliar de cerca de 0,75 L fornece gasolina para auxiliar partidas a frio quando necessário.'],
  battery: ['Bateria de 12 V', '12-volt battery', 'Polímero, chumbo e terminais metálicos', 'Fornece corrente ao motor de partida e aos módulos elétricos. O alternador a recarrega com o motor em funcionamento.'],
  starter: ['Motor de partida', 'Starter motor', 'Aço, alumínio e cobre', 'O solenoide engata o pinhão na cremalheira do volante para girar o virabrequim durante a partida.'],
  ecu: ['Central de injeção', 'Engine control unit', 'Carcaça metálica e conectores', 'Usa sinais de sensores para comandar injetores, ignição e outros atuadores do motor.'],
  powerLines: ['Cabos e chicote do motor', 'Power cables and engine harness', 'Cobre com isolamento', 'Ligam bateria, arranque, alternador e massa. O chicote liga a central aos sensores e atuadores.'],
  clutch: ['Embreagem', 'Clutch', 'Aço e material de atrito', 'O disco é prensado contra o volante para transmitir torque à caixa. O conjunto desacopla o motor para sair da imobilidade e trocar marchas.'],
  transmission: ['Câmbio manual JH3', 'JH3 manual transaxle', 'Carcaça metálica', 'A caixa manual de cinco marchas e o diferencial recebem torque da embreagem e o distribuem aos semieixos dianteiros.'],
  axle: ['Semieixo dianteiro', 'Front half shaft', 'Aço e coifas de borracha', 'As juntas homocinéticas transmitem o torque do diferencial à roda enquanto a suspensão e a direção se movem.'],
  exhaustPipe: ['Tubulação do escapamento', 'Exhaust piping', 'Tubos metálicos e junta flexível', 'Conduz os gases do catalisador até os silenciosos. A junta flexível absorve parte dos movimentos entre motor e carroceria.'],
  resonator: ['Silencioso intermediário', 'Center exhaust silencer', 'Carcaça metálica', 'Atenua faixas de ruído antes de os gases chegarem ao silencioso traseiro.'],
  muffler: ['Silencioso traseiro', 'Rear exhaust silencer', 'Carcaça metálica', 'Reduz a pressão sonora do escape e descarrega os gases pela ponteira traseira.'],
} as const satisfies Record<string, Details>
export type PartKind = keyof typeof descriptions

export type PartInfo = {
  id: string
  kind: PartKind
  name: string
  english: string
  material: string
  role: string
  index?: number
}
export function describe(kind: PartKind, index?: number, qualifier = ''): PartInfo {
  const [name, english, material, role] = descriptions[kind]
  return { id: [kind, index, qualifier].filter(item => item !== undefined && item !== '').join('-'), kind,
    name: [name, index, qualifier].filter(item => item !== undefined && item !== '').join(' '),
    english, material, role, index }
}
