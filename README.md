# Portfólio — Roblox Studio / Luau

Portfólio em duas "realidades", Céu de dia e Vazio das 19h às 6h (pela hora do aparelho), com painel de administração, avaliações de clientes e conteúdo em português e inglês (segue o idioma do aparelho; o botão PT/EN troca).

## Recursos

- `/`: portfólio de currículo (dados fixos em `config/profile.ts`, galeria vinda do painel)
- `/servicos`: valores, contato e avaliações para clientes de mapas, separada do currículo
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

Testes no navegador (depois do build): `PLAYWRIGHT_CHANNEL=msedge npm run test:browser`.

Sem Supabase, `PORTFOLIO_FIXTURE_FILE=tests/fixtures/content.json` mostra a página com conteúdo de teste.

Histórico de versões em [`docs/notas/`](docs/notas/).
