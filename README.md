# Renault 1.0 SCe · Sandero 2018

Simulador de bancada do B4D HS brasileiro. O modelo e a iluminação são gerados em tempo real em Three.js. Cada cilindro percorre os quatro tempos nos seus próprios 720° de ciclo, e o motor pode ser inspecionado em movimento ou congelado em qualquer ângulo.

## Executar

Use Node.js 20.19+ ou 22.12+ e um navegador com WebGL 2. A partir da raiz de `generative-art`:

```sh
cd works/renault-sandero-engine
npm install
npm run dev
```

Abra o endereço impresso pelo Vite. Para compilar a aplicação, execute `npm run build`. O resultado estático em `dist/` pode ser servido em um subdiretório HTTP.

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

Os testes de interface podem usar o Chrome instalado com `PLAYWRIGHT_CHANNEL=chrome` no ambiente. Eles capturam os sete modos, a vista móvel e a curva de pressão em `test-results/`.

## Explorar o motor

- Em **Corte técnico**, use **Ângulo manual** para pausar em qualquer posição entre 0° e 720°. O cilindro 1 fica no lado da corrente.
- Em **Combustão**, selecione um cilindro na telemetria. Use **Ver centelha** para congelar o disparo da vela e **Ver chama** para congelar a propagação da chama. A queima substitui visualmente as partículas da mistura, e os gases queimados aparecem em tom neutro na expansão e no escape. A janela angular e as cores da chama são didáticas. [MIT, ignição e propagação da chama](https://ocw.mit.edu/courses/2-61-internal-combustion-engines-spring-2017/35c1c5bbf304c0f41e1de0cec0b0ee85_MIT2_61S17_lec10.pdf)
- Em **Injeção**, selecione um cilindro e use **Congelar jato** para ver o combustível sair da ponta do injetor para o duto, antes das válvulas de admissão. O dourado indica o jato no duto. Use **Ver mistura entrar** para ver o fluxo azul passar pelas válvulas depois que o injetor fecha. A duração, o ângulo e a dispersão são ilustrativos. [Catálogo Renault 2018](https://autocatalogarchive.com/wp-content/uploads/2019/04/Renault-Sandero-2018-BR.pdf) · [Referência física do injetor Gauss GI9188](https://www.gauss.com.br/uploads/2024/10/23/mLV4UL1nkR4PeCIXECtksJoTwrLZZvkXxxR1UjN5.pdf)
- Em **Peças**, pesquise em português ou inglês. Selecione um resultado, isole a peça ou execute a demonstração quando disponível.
- Em **Ajustes**, altere fase, duração, levantamento, biela, combustível e qualidade gráfica. A taxa geométrica exibida muda com o comprimento da biela, mantendo fixos bloco, pistão e cabeçote. A qualidade alta ativa oclusão ambiente (GTAO) e bloom. A qualidade adaptativa ajusta a resolução conforme o tempo de quadro.
- **Gráficos da simulação** acompanha o ângulo ou a rotação atual. Use o cursor ou as setas do teclado para consultar outros valores.
- Ao ligar, o motor parte de 950 rpm. Segure **Acelerar** para subir o giro e solte para voltar ao **RPM alvo**. **Desacelerar** reduz progressivamente até a marcha lenta. O campo **RPM alvo** permite sustentar outra rotação e o conta-giros acompanha a rotação efetiva.
- O som sintético é ativado ao ligar o motor. Volume e silêncio ficam disponíveis nos controles. A cadência sonora segue a rotação efetiva em tempo real, inclusive em câmera lenta.

## Arquitetura e unidades

- `src/engine/specifications/` concentra as dimensões. A função `mm()` converte milímetros em metros. No mundo 3D, X acompanha as árvores, Y segue o curso do pistão e Z aponta para o lado de admissão. As unidades internas de distância e volume são metros e metros cúbicos.
- `src/engine/kinematics/`, `timing/`, `combustion/` e `telemetry/` contêm funções avaliáveis sem DOM ou WebGL. O ângulo é medido em graus no ciclo e convertido para radianos na trigonometria.
- `src/engine/components/`, `geometry/` e `materials/` constroem e posicionam as peças. As bielas são orientadas pelo vetor entre o centro do moente e o pino do pistão. As engrenagens e os comandos usam relação 2:1, e o ajuste de fase atua no eixo e no perfil de abertura correspondente.
- `src/scene/` contém câmera, iluminação, renderização, corte, seleção e efeitos de gases. `src/ui/` reúne os controles e a telemetria em React. `src/audio/` sintetiza a cadência 1–2–3 com pulsos de pressão, ressonâncias de escape e ruído de admissão que mudam com a rotação e a carga estimada. A resposta de aceleração livre é didática. O som é gerado pelo código, sem gravações.

## Auditoria técnica · 21/11/2026

O recorte é o Sandero brasileiro 1.0 SCe Flex 2018, com o índice B4D 401 registrado pela Renault. O manual, o catálogo comercial e a desmontagem comparativa com a Renault Academy confirmam as características abaixo. Os catálogos de reposição acrescentam medidas nominais, que orientam a geometria sem estabelecer tolerâncias de fabricação da Renault.

| Item | Evidência e aplicação no simulador |
| --- | --- |
| Motor e cilindrada | **Documentado.** B4D 401, três cilindros em linha, 12 válvulas, 999 cm³, diâmetro de 71 mm e curso de 84,1 mm. O raio de manivela calculado é 42,05 mm. [Manual](https://cdn.group.renault.com/ren/br/renault-new-cars/editorial/manuais/manuais-sandero/2018/NU1192-8-B52-PTB.pdf#page=163) · [Renault, identificação do índice](https://cdn.group.renault.com/ren/br/renault-new-cars/editorial/doc-renault-do-brasil/tabela-ruido-site-renault.pdf.asset.pdf/c692ecbc84.pdf) |
| Ficha comercial | **Documentado.** 12:1, injeção multiponto sequencial, 82/79 cv a 6.300 rpm e 10,5/10,2 kgfm a 3.500 rpm, na ordem etanol/gasolina. O manual registra 6.250 rpm para a mesma potência; a curva segue o catálogo. O manual indica marcha lenta de 950 ± 50 rpm e avanço inicial de 5° ± 2°. O simulador inicia com 5° antes do ponto morto superior. A faixa de controle até 6.500 rpm é um limite da interface. [Catálogo brasileiro de 2018](https://autocatalogarchive.com/wp-content/uploads/2019/04/Renault-Sandero-2018-BR.pdf) · [Manual](https://cdn.group.renault.com/ren/br/renault-new-cars/editorial/manuais/manuais-sandero/2018/NU1192-8-B52-PTB.pdf#page=163) |
| Peças específicas do HS | **Documentado em desmontagem.** Dois variadores, corrente de rolos com jato de óleo, coletor de escape integrado ao cabeçote e catalisador fixado à saída comum. A bomba de óleo fica na tampa da distribuição e tem regulação termostática de vazão/pressão. O trocador de calor usa o líquido de arrefecimento. O desenho exato das peças e dutos é aproximado. [Desmontagem comparativa, pp. 22–31](https://omecanico.com.br/wp-content/uploads/2023/01/Mecanico_ed345_PDF-site-Links.pdf) |
| Numeração e cinemática | **Documentado e verificado em código.** Cilindro 1 do lado da corrente e ordem 1–2–3. Uma ignição a cada 240° do virabrequim, duas voltas por ciclo e comandos a meia rotação. As manivelas têm 120° de separação geométrica. Os testes verificam curso, fases, continuidade e a posição dos dois olhais das bielas na malha 3D. [Desmontagem comparativa](https://omecanico.com.br/manutencao-do-motor-b4d-ls-1-0-3-renault-kwid-parte2/) |
| Pistões, pinos e mancais | **Referência dimensional.** Pistão HS de 70,94 mm nominais (faixa publicada de 70,933–70,947 mm). O catálogo MAHLE P9848, relacionado ao 401 pela Motorservice, especifica pino de 18 × 48 mm, altura de compressão de 24,4 mm mais ressalto de 1,6 mm e anéis de 1 / 1,2 / 2 mm. Os diâmetros nominais de 38 mm do moente e 39 mm do colo principal seguem a tabela de bronzinas da família B4D. A forma detalhada da coroa e os revestimentos permanecem estilizados. [MAHLE P9848, BB-758-J e BC-868-J](https://www.imperialsa.com.ar/webfiles/imperial/productos/566/archivos/CONJUNTOS%2C%20SUB%20CONJUNTOS%2C%20COJINETES.pdf) · [Motorservice](https://autocatalog-eu.com/pictures/PICS/4885_DOC/_pt-br_2743563.pdf) · [Desmontagem](https://omecanico.com.br/manutencao-do-motor-b4d-ls-1-0-3-renault-kwid-parte2/) |
| Biela e válvulas | **Medidas de referência e inferência.** O catálogo da biela de reposição B4D publica 94 mm para a haste, na cota C do desenho. O modelo aproxima os limites dessa cota pelas bordas internas dos olhais e soma os raios dos furos de 18 e 40,8 mm, chegando a uma estimativa de 123,4 mm entre centros. A malha do olhal maior usa o alojamento de aproximadamente 41,04 mm indicado na tabela de bronzinas da MAHLE. A Renault Academy ressalta que HS e LS têm referências distintas de biela. As válvulas seguem as dimensões nominais de reposição RIC para Sandero/Logan Flex (cabeça de 28 mm na admissão e 23,9 mm no escape). A inclinação das hastes e a disposição dos tuchos são reconstruções. [Desenho e tabela da biela 99-0797](https://www.comercialdelmotor.com/pdf/catalogo-bielas.pdf) · [RIC RA 1475 / RE 1476](https://riccomponentes.com.br/wp-content/uploads/2023/04/Catalogo2023-2024-FINAL-EM-PDF.pdf) |
| Troca de gases e pressão | **Modelo didático testado.** O fluxo de escape acompanha a abertura antes do fim da expansão. A compressão da carga começa após fechar a admissão. A injeção pulveriza no duto uma vez por cilindro e ciclo no modelo nominal; o deslocamento de fase afeta sua janela ilustrada. A admissão pode transportar combustível que já estava no duto enquanto o injetor está fechado. Estratégias transitórias e de corte dependem da calibração da ECU. O cálculo de pressão usa compressão e expansão politrópicas, liberação gradual de calor e descarga após a abertura do escape. As partículas ilustram o retorno pelo duto de admissão na sobreposição e após o início da subida do pistão em um ciclo lento. Vazões, trocas térmicas e efeitos de RPM e carga na pressão ficam fora do cálculo. [MIT, admissão e escape](https://ocw.mit.edu/courses/2-61-internal-combustion-engines-spring-2017/resources/mit2_61s17_lec8/) · [MIT, formação da mistura no duto](https://ocw.mit.edu/courses/2-61-internal-combustion-engines-spring-2017/ea6fff400434e4163a91c1579ccf7236_MIT2_61S17_lec7.pdf) |
| Desempenho | **Interpolado.** A curva de torque representa uma estimativa a plena carga e passa pelo pico publicado. A potência deriva do torque e da rotação e atinge o pico de catálogo. Os pontos restantes da curva são didáticos. |

A geometria da corrente usa relação 19:38 baseada em um kit de reposição do período e na relação cinemática de 2:1. O passo, o número de elos desenhados e a posição dos elos coloridos são aproximações. O modelo também aproxima o espaçamento entre cilindros, o roteamento dos acessórios e o contorno de carcaças. [Kit de reposição para Sandero 2017–2019](https://www.umec.com.br/kit-corrente-comando-sandero-1-0-12v-2017-2018-2019-92732-ok00135cpv/p)

O curso permanece fixo quando se altera a biela. Como o bloco e o cabeçote ficam no mesmo lugar, a diferença de altura do pistão no ponto morto superior altera o volume residual em área do cilindro × diferença de comprimento. A taxa nominal é 12:1 no ajuste de referência. O volume residual nominal equivale a aproximadamente 30,27 cm³ por cilindro.

### Limites da verificação

- O comprimento entre centros da biela HS, as posições dos acessórios, o sentido observado da polia, a geometria dos dutos e as folgas reais de montagem exigem desenho de fabricação ou medições de um B4D 401 identificado.
- A duração e o levantamento de válvulas, as faixas reais dos variadores e os mapas de centelha e injeção exigem documentação de serviço/calibração ou medições instrumentadas.
- A pressão real exige aquisição em cilindro. A curva real de desempenho exige dinamômetro com identificação de combustível e condições de ensaio. A meta de 60 FPS depende do equipamento e do modo de visualização.

### Referências visuais complementares

- [Demonstração comparativa com a Renault Academy Brasil](https://www.youtube.com/watch?v=D5VGJ2Q3ZrY).
- [Tampa de válvulas original 132659136R](https://loja.navesa.com.br/tampa-de-valvula-para-renault-sandero-1-0-12v-2017-ate-2022-cod-132659136r) e [coletor de admissão original 140034183R](https://www.icaraautodesmonte.com.br/mecanica/injecao/coletores-de-admissao/coletor-de-admissao-renault-sandero-logan-1-0-3cc-20172020).
- [Catálogo de arrefecimento Valclei, família B4D](https://valclei.com.br/wp-content/uploads/2024/12/Catalogo_Motores_Valclei_Web.pdf#page=39) e [catalisador Sandero/Logan Flex, DSTAL MP-0533](https://www.dstal.com.br/catalisadores/catalisador-especifico/catalisador-coletor-logan-sandero-1-0-12v-2017-a-2020).
