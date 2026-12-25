import type { LocalizedText } from "./portfolio";

// Dados do currículo mostrados no site. Mudam por código.
// Nunca colocar aqui telefone, idade, data de nascimento, endereço ou escola,
// nem números, processos ou resultados internos de empresa (só o resultado próprio já escolhido abaixo).

export type FeaturedProject = {
  id: "planilha" | "automacao" | "dados";
  title: LocalizedText;
  /** O que ele fez, em uma frase; o resultado vem em destaque na linha de baixo. */
  about: LocalizedText;
  result: LocalizedText;
  link?: { url: string; label: LocalizedText };
};

export type Profile = {
  name: string;
  tagline: LocalizedText;
  email: string;
  links: { linkedin: string; github: string };
  /** Visitas do jogo Build a Bunker: ele fez o mapa, o jogo é do cliente. */
  visits: LocalizedText;
  proofs: { value: LocalizedText; label: LocalizedText }[];
  featured: FeaturedProject[];
  jobs: { role: LocalizedText; org: string; period: LocalizedText; bullets: LocalizedText[] }[];
  education: LocalizedText[];
  courses: LocalizedText[];
  skills: { name: LocalizedText; detail: LocalizedText }[];
};

const t = (pt: string, en: string): LocalizedText => ({ en, pt });

const VISITS = t("3,6 mi", "3.6M");
const GITHUB = "https://github.com/ezequielbr19567-hue";

export const PROFILE: Profile = {
  name: "Ezequiel Brasil Pothin Filho",
  tagline: t(
    "Busco estágio em TI ou administrativo no Rio Grande do Sul, no turno da tarde.",
    "Looking for an IT or administrative internship in Rio Grande do Sul, Brazil, in the afternoons.",
  ),
  email: "ezequielbrfilho@hotmail.com",
  links: { linkedin: "https://www.linkedin.com/in/ezequiel-filho-327404352", github: GITHUB },
  visits: VISITS,
  proofs: [
    {
      value: "16",
      label: t("vendedores passaram a usar a planilha que criei", "salespeople adopted the spreadsheet I built"),
    },
    {
      value: t("2º", "2nd"),
      label: t(
        "lugar entre cerca de 80 aprendizes em uma campanha interna",
        "place among about 80 apprentices in an internal campaign",
      ),
    },
    {
      value: "Bronze",
      label: t("estadual (RS) na OBMEP, nível 3", "state medal (RS, Brazil) in the OBMEP math olympiad, level 3"),
    },
    {
      value: VISITS,
      label: t("visitas no Build a Bunker, jogo de um cliente em que fiz o mapa", "visits to Build a Bunker, a client's Roblox game whose map I built"),
    },
  ],
  featured: [
    {
      id: "planilha",
      title: t("Planilha para a equipe (Excel)", "Team spreadsheet (Excel)"),
      about: t("Criei no Excel uma planilha para o dia a dia da equipe de vendas.", "I built an Excel spreadsheet for the sales team's daily work."),
      result: t("16 vendedores passaram a usá-la.", "16 salespeople adopted it."),
    },
    {
      id: "automacao",
      title: t("Automação de rotina (Power Automate)", "Routine automation (Power Automate)"),
      about: t(
        "Automatizei no Power Automate uma rotina do trabalho, ligada a planilhas do Excel.",
        "I automated a work routine in Power Automate, linked to Excel spreadsheets.",
      ),
      result: t(
        "Fiquei em 2º lugar entre cerca de 80 aprendizes em uma campanha interna.",
        "I placed 2nd among about 80 apprentices in an internal campaign.",
      ),
    },
    {
      id: "dados",
      title: t("Salvamento de dados do jogador (Luau)", "Saving player data (Luau)"),
      about: t(
        "Programei no Roblox o que guarda o dinheiro do jogador: tenta gravar até 3 vezes e não grava por cima se a leitura falhar.",
        "I coded what keeps a player's money safe on Roblox: it tries to save up to 3 times and never overwrites the balance if loading fails.",
      ),
      result: t("Salva também quando o servidor fecha.", "It also saves when the server shuts down."),
      link: { url: `${GITHUB}/roblox-luau`, label: t("Ver o código no GitHub", "See the code on GitHub") },
    },
  ],
  jobs: [
    {
      role: t("Aprendiz", "Apprentice"),
      org: "Vero Internet",
      period: t("set. 2024 – set. 2026", "Sep 2024 – Sep 2026"),
      bullets: [
        t("Criei planilhas no Excel para uso da equipe.", "I built Excel spreadsheets for the team."),
        t("Atendi clientes na loja e pelo WhatsApp.", "I helped customers in the store and on WhatsApp."),
        t(
          "Fiz a compra de insumos e conferi a quantidade recebida com o recibo.",
          "I bought supplies and checked the quantity received against the receipt.",
        ),
        t("Acompanhei pedidos de instalação.", "I followed up on installation requests."),
      ],
    },
  ],
  education: [
    t("Ensino Médio em andamento (previsão dez. 2027)", "High school in progress (expected Dec 2027)"),
    t("Medalha de bronze estadual (RS) na 21ª OBMEP, nível 3 (dez. 2026)", "State bronze medal (RS, Brazil) in the 21st OBMEP math olympiad, level 3 (Dec 2026)"),
  ],
  courses: [
    t("Segurança cibernética do Google (Coursera, em andamento desde nov. 2026)", "Google Cybersecurity certificate (Coursera, in progress since Nov 2026)"),
    t("Ocupações Administrativas (CIEE, out. 2024 a out. 2026)", "Administrative occupations (CIEE, Oct 2024 to Oct 2026)"),
    t("Operador de Microcomputadores (Jovem Profissional, jul. 2023)", "Computer operator course (Jovem Profissional, Jul 2023)"),
    t("Inglês básico (Wizard, 2022)", "Basic English (Wizard, 2022)"),
  ],
  skills: [
    {
      name: "Excel",
      detail: t("SE, PROCV, SOMASES, tabela dinâmica, gráficos e formatação condicional", "IF, VLOOKUP, SUMIFS, pivot tables, charts and conditional formatting"),
    },
    { name: "Power Automate", detail: t("Automação de rotina ligada a planilhas", "Routine automation linked to spreadsheets") },
    { name: "Lua (Luau)", detail: t("Sistemas no Roblox", "Roblox systems") },
    { name: "Roblox Studio", detail: t("Mapas para clientes", "Maps for clients") },
    {
      name: t("GitHub, Vercel e Supabase", "GitHub, Vercel and Supabase"),
      detail: t(
        "Usei para publicar este site, com design e conteúdo meus e programação feita por um assistente de IA",
        "I used them to publish this site: my design and content, code by an AI assistant",
      ),
    },
    { name: t("Atendimento ao cliente", "Customer service"), detail: t("Na loja e pelo WhatsApp", "In the store and on WhatsApp") },
  ],
};
