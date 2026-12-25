# Portfólio do Ezequiel

Portfólio em duas "realidades", Céu de dia e Vazio das 19h às 6h (pela hora do aparelho), com painel de administração, avaliações de clientes e conteúdo em português e inglês (segue o idioma do aparelho; o botão PT/EN troca).

O design e o conteúdo são do Ezequiel, que também configurou a Vercel e o Supabase. A programação foi feita por um assistente de IA.

## Recursos

- `/`, a área pessoal: objetivo, projetos, experiência e contato (dados fixos em `config/profile.ts`), com uma passagem para os jogos
- `/servicos`, a área de jogos: mapas em órbita, galeria, valores, pedido e avaliações para clientes de mapas. Sempre no Vazio e sem nada do currículo; o caminho de volta só aparece para quem veio da área pessoal
- Entre as duas, uma viagem espacial em 3D. Um toque ou uma tecla a apressa; sem WebGL ou com economia de dados, a troca de página é a comum
- Os mapas têm um endereço só deles, em que a área pessoal não existe; é outro projeto na Vercel, sem banco, que pega do site principal o que já é público (veja `lib/areas.ts` e `.env.example`). Na Vercel, só o endereço principal mostra o currículo: qualquer outro, mesmo de um projeto antigo, mostra só os mapas. A pasta `luau-portfolio-base/` existe para duas cópias antigas que ainda publicam por ela: leva aos mapas
- Arte própria em SVG, som baixo sintetizado no navegador, que começa no primeiro clique, toque ou tecla
- Projetos, mídia (imagens e vídeos) e jogos com dados dinâmicos
- Modo desenvolvedor para editar o conteúdo pelo próprio site
- Avaliações com moderação e upload de imagens
- Contador de visitas

## Tecnologias

Next.js 15, React 19, TypeScript, Supabase e Vercel.

## Como rodar

Requer Node.js 22.

1. `npm ci`
2. Copie `.env.example` para `.env.local` e preencha as variáveis.
3. Execute os scripts de `supabase/` no SQL Editor do seu projeto Supabase.
4. `npm run dev`

## Testes

`npm test` e `npm run build`. O GitHub Actions executa os dois a cada push.

Testes no navegador (depois do build): `PLAYWRIGHT_CHANNEL=msedge npm run test:browser`. Para ir mais rápido, divida em partes ao mesmo tempo, com `BROWSER_PART=1/4` a `4/4` e um `BROWSER_PORT` para cada uma, de 10 em 10. `BROWSER_ONLY="space trip|orbit"` roda só as seções com esses nomes.

Sem Supabase, `PORTFOLIO_FIXTURE_FILE=tests/fixtures/content.json` mostra a página com conteúdo de teste.

Histórico de versões em [`docs/notas/`](docs/notas/).
