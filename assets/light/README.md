# Céus e iluminação

Os três panoramas foram obtidos na [Poly Haven](https://polyhaven.com/license) com licença [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

- [Kloofendal 38d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky), Greg Zaal e Jarod Guest. O céu diurno usa a versão de 2K em WebP.
- [Industrial Sunset 02 (Pure Sky)](https://polyhaven.com/a/industrial_sunset_02_puresky), Sergej Majboroda e Jarod Guest. O céu de fim de tarde usa a versão de 2K em WebP.
- [Construction Yard](https://polyhaven.com/a/construction_yard), Sergej Majboroda. A captura HDR de 1K serve de base para os reflexos e para a iluminação indireta.

O arquivo `reflections.bin` contém um atlas CubeUV de 768 × 1024, pré-calculado com `PMREMGenerator.fromEquirectangular` do Three.js r170. Para evitar que o sol já representado pela luz direcional apareça duas vezes, os pixels HDR com componente máxima acima de 20 foram reescalados para esse limite mantendo a proporção entre canais. Os níveis de rugosidade ficam no mesmo atlas. A codificação usa três bytes por pixel, em ordem RGB, com a raiz cúbica da intensidade linear dividida por 20 em cada canal e compressão gzip. O jogo lê os dados da textura de uma vez e os reutiliza ao trocar de personagem e de arena.
