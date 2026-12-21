# Splat Arena 2.0

Paintball 3D em primeira ou terceira pessoa. Você joga pela equipe azul contra seis bots. Vence quem fizer mais eliminações em três minutos. O jogo é local, sem multiplayer.

![Partida em terceira pessoa no Distrito Neon](celular/terceira-pessoa.jpg)

## Jogar

[**Abrir o jogo**](https://witterveloso.github.io/splat-arena-2/) · [**Ver a prévia no celular**](https://witterveloso.github.io/splat-arena-2/celular/)

No celular, deslize para percorrer as capturas ou toque para ampliar. Em **12 arenas**, selecione um campo para ver a imagem. Toque em **Jogar** para abrir o menu do jogo e vire o celular na horizontal para usar os controles de toque.

### Distrito Neon

[Entrar no Distrito Neon](https://witterveloso.github.io/splat-arena-2/?arena=neon) seleciona a nova arena mesmo se outra estiver salva. A primeira visita também começa com ela selecionada. As outras onze arenas mantêm a iluminação original.

As poças refletem a avenida em tempo real com uma câmera espelhada. A chuva, as ondulações, a neblina e o reflexo das luzes nas superfícies são calculados no navegador. Nos perfis médio e alto, o reflexo inclui os atletas. Em dispositivos com suporte a HDR no WebGL, esses perfis também aplicam brilho difuso aos letreiros. O perfil baixo reduz o tamanho do reflexo, omite os atletas na passagem espelhada e reaproveita a imagem quando a câmera está parada.

### Executar localmente

Use um navegador com WebGL 2 e aceleração gráfica. Na raiz do projeto, execute:

```sh
python3 -m http.server 3000
```

Acesse [localhost:3000](http://localhost:3000). Os módulos ES e o modelo GLB precisam de HTTP. A biblioteca Three.js, as fontes, as imagens e o modelo estão incluídos. Não há etapa de compilação. O fluxo existente em `.github/workflows/deploy-pages.yml` publica a raiz no GitHub Pages a cada envio para `main`.

Em **Personagem**, arraste a prévia para girar o atleta e alterne entre **Corpo inteiro** e **Ver detalhes**. Escolha um dos oito personagens, uma das 12 arenas e a dificuldade. Em **Configurações** é possível ajustar qualidade, câmera, sensibilidade e som. O navegador guarda as preferências localmente quando o armazenamento está disponível.

| Ação | Computador | Toque |
| --- | --- | --- |
| Mover e correr | WASD ou setas, Shift para correr | Direcional esquerdo, empurre até o topo para correr |
| Mirar | Mouse | Arraste à direita |
| Disparar | Segure o botão esquerdo | Segure a mira |
| Recarregar | R | Seta circular |
| Alternar câmera | V | Botão de câmera |
| Pausar | Esc | Botão de pausa |

Cada adversário é eliminado após três acertos. Você tem cinco pontos de vida e retorna em três segundos. O marcador comporta 40 bolinhas e a recarga leva 1,5 segundo.

## Visual 2.0

![Equipamento em detalhe na seleção de personagem](docs/athlete.webp)

As roupas usam detalhes das oito referências originais em pose T. A iluminação das viseiras, dos marcadores e dos coletes vem de uma captura de ambiente HDR. O reservatório mostra a tinta restante. Todos os atletas usam máscara integral durante a partida.

O jogo combina geometria 3D com [12 materiais fotografados](assets/surfaces/README.md), [céus panorâmicos e reflexos pré-calculados](assets/light/README.md). Em qualidade média e alta, mapas de normais e rugosidade dão relevo às superfícies e controlam o brilho do metal, asfalto e tecido. A qualidade baixa usa as fotos reduzidas e sombras estáticas.

| Antes | Agora |
| --- | --- |
| ![Protótipo em primeira pessoa](docs/beforeplay.webp) | ![Marcador e arena atualizados](docs/play.webp) |

- A arte do menu e o logotipo foram gerados a partir da [identidade Visual 2.0](https://github.com/witterveloso/splat-arena/tree/2831dfb/docs/visual-2.0/refs). Os retratos são versões WebP das referências individuais desse pacote. As miniaturas foram renderizadas a partir das arenas.
- As oito opções compartilham a base humana animada Vanguard. Variam em proporções, cabelo, máscara, equipamento e estampas. Confira a [origem do modelo e as condições de uso comercial](assets/ATLETAS.md).
- As arenas, obstáculos, atletas e efeitos são renderizados em tempo real com Three.js. As colisões de veículos, cilindros e outras formas curvas usam caixas aproximadas. No perfil baixo, o jogo reduz a resolução e desliga as sombras dinâmicas.
- Three.js r170 e utilitários sob [MIT](js/vendor/THREE_LICENSE). Bebas Neue e Montserrat sob [OFL](assets/fonts/).

## Testar

Com Node.js 22.7 ou superior, execute `node tests/simulation.test.mjs` para testar movimento, colisões, disparos, pontuação, recarga, navegação e retorno à partida.

Para os testes opcionais de navegador, deixe o servidor rodando e execute:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
```

O teste aceita `GAME_URL` e `CHROMIUM_PATH`. Verifica o acesso dos bots ao jogador nas 12 arenas, seleção e persistência, tiro, recarga, troca de câmera e pausa no Chromium em desktop e com toque emulado. O teste de navegação dá vida extra ao jogador parado e observa se os seis bots conseguem disparar em até 48 segundos simulados. A emulação não mede o desempenho em celulares físicos.
