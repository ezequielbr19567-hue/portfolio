import type { LocalizedText } from "./portfolio";

// Dados do currículo mostrados no site. Mudam por código.
// Nunca colocar aqui telefone, idade, data de nascimento, endereço ou escola.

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
      label: t("vendedores passaram a usar a planilha de metas que criei", "salespeople adopted the sales target spreadsheet I built"),
    },
    {
      value: t("2º", "2nd"),
      label: t("lugar entre cerca de 80 aprendizes, com uma automação no Power Automate", "place among about 80 apprentices, with a Power Automate automation"),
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
      title: t("Mensagens automáticas (Power Automate)", "Automated messages (Power Automate)"),
      problem: t(
        "Campanha da Vero: ensinar cerca de 2.000 funcionários a instalar um app novo e pedir indicação",
        "A Vero campaign: show about 2,000 employees how to install a new app and ask for a referral",
      ),
      action: t(
        "Aprendi com um colega, montei a minha automação ligada a uma planilha e adaptei para enviar por e-mail",
        "I learned from a coworker, built my own automation linked to a spreadsheet and adapted it to send e-mail",
      ),
      result: t("2º entre cerca de 80 aprendizes, 106 votos, R$\u00a0300", "2nd of about 80 apprentices, 106 votes, R$\u00a0300 prize"),
    },
    {
      id: "planilha",
      title: t("Planilha de metas", "Sales target spreadsheet"),
      problem: t(
        "Cada vendedor precisava calcular a própria meta (quatro pilares)",
        "Each salesperson had to calculate their own target (four pillars)",
      ),
      action: t("Criei a planilha seguindo o cálculo da gestora", "I built the spreadsheet following the manager's calculation"),
      result: t("Os 16 vendedores do litoral norte passaram a usá-la", "All 16 salespeople on the north coast adopted it"),
    },
  ],
  jobs: [
    {
      role: t("Aprendiz", "Apprentice"),
      org: "Vero Internet",
      period: t("set. 2024 – set. 2026", "Sep 2024 – Sep 2026"),
      bullets: [
        t(
          "Planilha de metas: criei a planilha em que cada vendedor calcula a própria meta; os 16 vendedores do litoral norte passaram a usá-la.",
          "Sales targets: I built the spreadsheet where each salesperson calculates their own target; all 16 salespeople on the north coast adopted it.",
        ),
        t(
          "Controle de ofertas: dividia no Excel a lista de clientes que cancelaram entre os colegas e criei um controle diário de quantas ofertas cada um fez.",
          "Offer tracking: I split the list of cancelled customers among coworkers in Excel and built a daily check of how many offers each one made.",
        ),
        t(
          "Instalações em condomínios: verificava a disponibilidade, abria o processo e contatava o síndico; das cerca de 40 instalações, 38 foram aprovadas.",
          "Condominium installations: I checked availability, opened the request and contacted the building manager; 38 of about 40 installations were approved.",
        ),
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
