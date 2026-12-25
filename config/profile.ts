import type { LocalizedText } from "./portfolio";

// Dados do currículo mostrados no site. Mudam por código.
// Nunca colocar aqui telefone, idade, data de nascimento, endereço ou escola,
// nem números, processos ou resultados internos de empresa (só o resultado próprio já escolhido abaixo).

export type FeaturedProject = {
  id: "bunker" | "automacao" | "planilha";
  title: LocalizedText;
  problem: LocalizedText;
  action: LocalizedText;
  result: LocalizedText;
  imageTitleMatch?: string;
};

export type Profile = {
  name: string;
  tagline: LocalizedText;
  email: string;
  links: { linkedin: string; github: string };
  proofs: { value: LocalizedText; label: LocalizedText }[];
  featured: FeaturedProject[];
  jobs: { role: LocalizedText; org: string; period: LocalizedText; bullets: LocalizedText[] }[];
  education: LocalizedText[];
  courses: LocalizedText[];
  skills: LocalizedText[];
};

const t = (pt: string, en: string): LocalizedText => ({ en, pt });

export const PROFILE: Profile = {
  name: "Ezequiel Brasil Pothin Filho",
  tagline: t("Crio mapas, sistemas e automações.", "I build maps, systems and automations."),
  email: "ezequielbrfilho@hotmail.com",
  links: {
    linkedin: "https://www.linkedin.com/in/ezequiel-filho-327404352",
    github: "https://github.com/ezequielbr19567-hue",
  },
  proofs: [
    {
      value: t("3,6 mi", "3.6M"),
      label: t("visitas no jogo Build a Bunker, para o qual fiz o mapa", "visits to the game Build a Bunker, whose map I built"),
    },
    {
      value: "16",
      label: t("vendedores passaram a usar a planilha que criei", "salespeople adopted the spreadsheet I built"),
    },
    {
      value: t("2º", "2nd"),
      label: t(
        "lugar entre cerca de 80 aprendizes em uma campanha interna, com uma automação no Power Automate",
        "place among about 80 apprentices in an internal campaign, with a Power Automate automation",
      ),
    },
    {
      value: "Bronze",
      label: t("estadual (RS) na OBMEP, nível 3", "state medal (RS, Brazil) in the OBMEP math olympiad, level 3"),
    },
  ],
  featured: [
    {
      id: "bunker",
      title: "Build a Bunker (2025)",
      problem: t("Um cliente americano precisava do mapa do jogo", "An American client needed the map for their game"),
      action: t(
        "Meu primeiro mapa pago, cobrado em três etapas (30%, 30%, 40%), traduzindo as mensagens",
        "My first paid map, billed in three stages (30%, 30%, 40%), translating the messages along the way",
      ),
      result: t(
        "10.000 Robux; o jogo chegou depois a 3,6 milhões de visitas",
        "10,000 Robux; the game later reached 3.6 million visits",
      ),
      imageTitleMatch: "Build a Bunker",
    },
    {
      id: "automacao",
      title: t("Automação de rotina (Power Automate)", "Routine automation (Power Automate)"),
      problem: t("Automatizar uma rotina do trabalho como aprendiz", "Automate a work routine during my apprenticeship"),
      action: t(
        "Montei a automação no Power Automate, ligada a planilhas do Excel",
        "I built the automation in Power Automate, linked to Excel spreadsheets",
      ),
      result: t(
        "2º lugar entre cerca de 80 aprendizes em uma campanha interna",
        "2nd place among about 80 apprentices in an internal campaign",
      ),
    },
    {
      id: "planilha",
      title: t("Planilha para a equipe (Excel)", "Team spreadsheet (Excel)"),
      problem: t("A equipe precisava de uma planilha para o trabalho", "The team needed a spreadsheet for its work"),
      action: t("Criei a planilha no Excel", "I built the spreadsheet in Excel"),
      result: t("16 vendedores passaram a usá-la", "16 salespeople adopted it"),
    },
  ],
  jobs: [
    {
      role: t("Aprendiz", "Apprentice"),
      org: "Vero Internet",
      period: t("set. 2024 – set. 2026", "Sep 2024 – Sep 2026"),
      bullets: [
        t(
          "Automação: montei no Power Automate a automação de uma rotina ligada a planilhas do Excel.",
          "Automation: I built a Power Automate flow for a routine linked to Excel spreadsheets.",
        ),
        t("Planilhas: criei planilhas no Excel para uso da equipe.", "Spreadsheets: I built Excel spreadsheets for the team."),
        t("Atendimento: atendi clientes na loja e pelo WhatsApp.", "Customer service: I helped customers in the store and on WhatsApp."),
        t(
          "Compras: fiz a compra de insumos e conferi a quantidade recebida com o recibo.",
          "Purchasing: I bought supplies and checked the quantity received against the receipt.",
        ),
        t("Instalações: acompanhei pedidos de instalação.", "Installations: I followed up on installation requests."),
      ],
    },
  ],
  education: [t("Ensino Médio em andamento (previsão dez. 2027)", "High school in progress (expected Dec 2027)")],
  courses: [
    t("Segurança cibernética do Google (em andamento)", "Google Cybersecurity certificate (in progress)"),
    t("Ocupações Administrativas (CIEE, out. 2026)", "Administrative occupations (CIEE, Oct 2026)"),
    t("Operador de Microcomputadores (jul. 2023)", "Computer operator course (Jul 2023)"),
    t("Inglês (Wizard, 2022)", "English (Wizard, 2022)"),
  ],
  skills: [
    "Excel",
    "Power Automate",
    "Lua (Luau)",
    "Roblox Studio",
    t("Atendimento ao cliente", "Customer service"),
  ],
};
