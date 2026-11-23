import type { PartKind } from './components/catalog'
import type { VehicleSystem } from './components/vehicle-systems'
import { burnDuration, injectionWindow, valveWindow, type Timing } from './timing/cycle'

type Family = { title: string, parts: PartKind[], explanation: string, system?: VehicleSystem }
export const families: Family[] = [
  { title: 'Movimento do pistão', parts: ['piston','pin','rod','crank','flywheel'], explanation: 'A pressão empurra o pistão. O pino articula a biela, que empurra o moente fora do centro e faz girar o virabrequim e o volante.' },
  { title: 'Vedação e estrutura', parts: ['block','liner','rings','gasket','head','cover','bedplate','fasteners'], explanation: 'O cilindro guia o pistão. Os anéis vedam a passagem dos gases. A junta, comprimida entre cabeçote e bloco, separa a câmara das passagens de água e óleo.' },
  { title: 'Sincronismo', parts: ['sprocket','chain','guide','phaser','intakecam','exhaustcam','lobe','tappet','spring','intake','exhaust','timingcover'], explanation: 'O virabrequim puxa a corrente. A cada duas voltas dele, os comandos dão uma. O ressalto empurra o tucho e abre a válvula. A mola volta a fechá-la.' },
  { title: 'Lubrificação', system:'lubrication', parts: ['sump','oilpump','oilregulator','oilfilter','oilcooler','bearings','chainjet'], explanation: 'O pescador aspira do cárter. A bomba fornece óleo aos ramais que alimentam os mancais, os comandos e o jato da corrente. O óleo retorna por gravidade.' },
  { title: 'Percurso do ar', system:'intake', parts:['airbox','airfilter','airduct','throttle','manifold'], explanation:'O ar atravessa o filtro. A borboleta regula a entrada e o coletor distribui ar aos dutos dos cilindros.' },
  { title: 'Alimentação', system:'fuel', parts:['fuelTank','fuelPump','fuelFilter','fuelLine','rail','injector','coldStart'], explanation:'A bomba leva combustível do tanque pelo filtro até a flauta. O injetor dosa o jato no duto. Na partida a frio, o reservatório auxiliar pode fornecer gasolina.' },
  { title: 'Ignição', parts:['sensor','connector','ecu','coil','plug','chamber'], explanation:'Os sensores informam a posição do motor. A central comanda a bobina, a vela dá a centelha e a chama se propaga pela mistura.' },
  { title: 'Escape', system:'exhaust', parts:['exhaustmanifold','catalyst','exhaustPipe','resonator','muffler'], explanation:'Os gases deixam o cabeçote pelo coletor e passam pelo catalisador. Os silenciosos atenuam os pulsos antes da saída pela ponteira.' },
  { title: 'Arrefecimento', system:'cooling', parts:['water','hoses','coolantLines','thermostat','radiator','fan','expansionTank'], explanation:'A bomba circula o líquido pelo motor. Com o aquecimento, a válvula termostática abre passagem ao radiador. O calor passa para o ar.' },
  { title: 'Partida e recarga', system:'electrical', parts:['battery','powerLines','starter','belt','pulley','alternator'], explanation:'A bateria alimenta o arranque. Depois da partida, o motor movimenta a correia e o alternador passa a fornecer energia elétrica.' },
  { title: 'Transmissão', system:'drivetrain', parts:['clutch','transmission','axle'], explanation:'A embreagem acoplada transmite torque do volante ao câmbio. Com marcha engatada, o diferencial distribui torque aos semieixos.' },
]
export type Lesson = 'cycle' | 'drive'
export type Step = { title:string, text:string, kind:PartKind, phase:number, system?:VehicleSystem }
export function stepsFor(lesson: Lesson, timing: Timing): Step[] {
  const injection = injectionWindow(timing)
  const opening = valveWindow('exhaust', timing).open
  if (lesson === 'cycle') return [
    {title:'Pulverização', kind:'injector', phase:injection.start + injection.duration / 2, text:'O jato parte do injetor e entra no duto, antes das válvulas de admissão.'},
    {title:'Admissão', kind:'intake', phase:valveWindow('intake', timing).center, text:'O pistão desce e a mistura passa pela válvula aberta.'},
    {title:'Compressão', kind:'piston', phase:660, text:'Com as válvulas fechadas, o pistão sobe e reduz o volume da mistura.'},
    {title:'Centelha', kind:'plug', phase:721-timing.advance, text:'A vela inicia a queima perto do topo da compressão.'},
    {title:'Expansão', kind:'chamber', phase:burnDuration * .65-timing.advance, text:'A frente de chama avança e a pressão empurra o pistão.'},
    {title:'Antes da abertura', kind:'exhaust', phase:opening-1, text:'O pistão já está descendo. O escape ainda está fechado.'},
    {title:'Abertura do escape', kind:'exhaust', phase:(opening+180)/2, text:'A válvula abre enquanto o pistão ainda desce. Os gases sob pressão começam a sair.'},
    {title:'Fundo do curso', kind:'exhaust', phase:180, text:'O pistão chega ao fundo com o escape aberto. Compare o levantamento com a etapa anterior.'},
    {title:'Expulsão dos gases', kind:'exhaust', phase:270, text:'Ao subir, o pistão desloca os gases restantes para o coletor.'},
  ]
  return [
    {title:'Alimentar a partida',kind:'battery',system:'electrical',phase:0,text:'Antes da primeira combustão, a bateria fornece corrente ao motor de partida.'},
    {title:'Começar a girar',kind:'starter',system:'electrical',phase:15,text:'O pinhão do arranque engata na coroa do volante e põe o virabrequim em movimento.'},
    {title:'Admitir ar',kind:'airfilter',system:'intake',phase:470,text:'O ar entra pela caixa do filtro e segue até as válvulas.'},
    {title:'Fornecer combustível',kind:'fuelPump',system:'fuel',phase:410,text:'A bomba no tanque alimenta a flauta. O injetor pulveriza o combustível no duto de admissão.'},
    {title:'Produzir trabalho',kind:'chamber',phase:burnDuration*.65-timing.advance,text:'A queima empurra o pistão. A biela transmite o esforço ao virabrequim. O arranque pode desacoplar.'},
    {title:'Lubrificar',kind:'bearings',system:'lubrication',phase:90,text:'Enquanto o motor gira, a bomba mantém óleo entre os colos do virabrequim e as bronzinas.'},
    {title:'Retirar calor',kind:'thermostat',system:'cooling',phase:90,text:'Frio, o motor restringe a passagem pelo radiador. Ao aquecer, a válvula abre progressivamente e aumenta a troca de calor com o ar.'},
    {title:'Recarregar',kind:'alternator',system:'electrical',phase:100,text:'A correia gira o alternador, que alimenta os consumidores e recarrega a bateria.'},
    {title:'Desacoplar',kind:'clutch',system:'drivetrain',phase:120,text:'Com o pedal pressionado, o volante pode girar sem impor sua rotação ao eixo de entrada do câmbio.'},
    {title:'Acoplar',kind:'clutch',system:'drivetrain',phase:140,text:'Ao soltar o pedal, o disco é prensado contra o volante. O eixo de entrada passa a receber torque.'},
    {title:'Chegar às rodas',kind:'axle',system:'drivetrain',phase:160,text:'Com uma marcha engatada, o câmbio transmite torque ao diferencial e aos semieixos dianteiros.'},
  ]
}
