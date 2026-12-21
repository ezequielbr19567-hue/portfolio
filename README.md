# Portfólio — Roblox Studio / Luau

Site de portfólio com painel de administração, avaliações de clientes e conteúdo em português e inglês.

## Recursos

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

Histórico de versões em [`docs/notas/`](docs/notas/).
