export type MedcofArea =
  | 'Clínica Médica'
  | 'Ginecologia e Obstetrícia'
  | 'Pediatria'
  | 'Medicina Preventiva'
  | 'Cirurgia Geral';

export type MedcofRelevance = 'Diamante' | 'Alta' | 'Média' | 'Baixa' | 'Geral';

export interface MedcofLesson {
  id: string;
  block: number;
  title: string;
  area: MedcofArea;
  relevance: MedcofRelevance;
  initialPdfProgress: number;
}

export const MEDCOF_TOTAL_BLOCKS = 26;
export const MEDCOF_INITIAL_GLOBAL_PROGRESS = 0;

export const MEDCOF_BLOCK_INITIAL_PROGRESS: Record<number, number> = {
  "1": 0,
  "2": 0,
  "3": 0,
  "4": 0,
  "5": 0,
  "6": 0,
  "7": 0,
  "8": 0,
  "9": 0,
  "10": 0,
  "11": 0,
  "12": 0,
  "13": 0,
  "14": 0,
  "15": 0,
  "16": 0,
  "17": 0,
  "18": 0,
  "19": 0,
  "20": 0,
  "21": 0,
  "22": 0,
  "23": 0,
  "24": 0,
  "25": 0,
  "26": 0
};

export const MEDCOF_SCHEDULE: MedcofLesson[] = [
  {
    "id": "b01-01",
    "block": 1,
    "title": "Anemias Hipoproliferativas II",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-02",
    "block": 1,
    "title": "Modificações do Organismo Materno",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-03",
    "block": 1,
    "title": "Desenvolvimento Infantil",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-04",
    "block": 1,
    "title": "Níveis de Prevenção",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-05",
    "block": 1,
    "title": "Choque e Ressuscitação Hemostática",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-06",
    "block": 1,
    "title": "Avaliação Global do Hemograma",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-07",
    "block": 1,
    "title": "Ultrassonografia em Obstetrícia",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-08",
    "block": 1,
    "title": "Alimentação Infantil",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-09",
    "block": 1,
    "title": "Trauma: Vias Aéreas",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-10",
    "block": 1,
    "title": "Alterações no Neurodesenvolvimento - TEA e TDAH",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-11",
    "block": 1,
    "title": "Anemias Hipoproliferativas I",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-12",
    "block": 1,
    "title": "Assistência ao Pré-Natal",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-13",
    "block": 1,
    "title": "Aleitamento Materno",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-14",
    "block": 1,
    "title": "Indicadores de Saúde",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b01-15",
    "block": 1,
    "title": "Introdução ao Trauma e Atendimento Inicial",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-01",
    "block": 2,
    "title": "Neurovascular II: HSA e AVCh",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-02",
    "block": 2,
    "title": "Malformações Mullerianas",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-03",
    "block": 2,
    "title": "Febre sem Sinais Localizatórios",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-04",
    "block": 2,
    "title": "Trauma: Medidas Auxiliares, FAST e demais avaliações",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-05",
    "block": 2,
    "title": "Embriologia do Sistema Genital Feminino",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-06",
    "block": 2,
    "title": "Doença Renal Crônica e Lesão Renal Aguda",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-07",
    "block": 2,
    "title": "Trauma: Populações especiais",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-08",
    "block": 2,
    "title": "Miscelânea em Nefropediatria",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-09",
    "block": 2,
    "title": "Assistência ao Pré-Natal na APS",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-10",
    "block": 2,
    "title": "Neurovascular I: AIT e AVCi",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-11",
    "block": 2,
    "title": "Anatomia Pélvica Feminina",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-12",
    "block": 2,
    "title": "Nefrologia Pediátrica",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-13",
    "block": 2,
    "title": "Testes Diagnósticos",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b02-14",
    "block": 2,
    "title": "Trauma de Tórax",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-01",
    "block": 3,
    "title": "Dispepsia e DRGE",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-02",
    "block": 3,
    "title": "Doença Inflamatória Pélvica Aguda",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-03",
    "block": 3,
    "title": "Violência Contra a Criança e o Adolescente",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-04",
    "block": 3,
    "title": "Trauma Urológico",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-05",
    "block": 3,
    "title": "Úlcera péptica, H. pylori, Gastrite Atrófica",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-06",
    "block": 3,
    "title": "Úlceras Genitais",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-07",
    "block": 3,
    "title": "Diarreia Crônica e Doenças Funcionais",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-08",
    "block": 3,
    "title": "Sífilis",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-09",
    "block": 3,
    "title": "Corrimentos Vaginais",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-10",
    "block": 3,
    "title": "Alergia Alimentar, Refluxo e Constipação",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-11",
    "block": 3,
    "title": "Determinação Social do Processo Saúde-Doença e Promoção de Saúde",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b03-12",
    "block": 3,
    "title": "Trauma Abdominal",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-01",
    "block": 4,
    "title": "Artrites Microcristalinas (Gota e CPPD)",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-02",
    "block": 4,
    "title": "Fibromialgia",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-03",
    "block": 4,
    "title": "Sofrimento Fetal Agudo",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-04",
    "block": 4,
    "title": "Desnutrição e Vitaminas",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-05",
    "block": 4,
    "title": "Trauma Musculoesquelético",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-06",
    "block": 4,
    "title": "Trauma de Pescoço",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-07",
    "block": 4,
    "title": "Introdução às Artrites e Artrite Reumatoide (AR)",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-08",
    "block": 4,
    "title": "Espondiloartrites",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-09",
    "block": 4,
    "title": "Obesidade e Síndrome Metabólica",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-10",
    "block": 4,
    "title": "Trauma de Pelve",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-11",
    "block": 4,
    "title": "Trauma Raquimedular",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-12",
    "block": 4,
    "title": "Osteoartrite",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-13",
    "block": 4,
    "title": "Puberdade",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-14",
    "block": 4,
    "title": "Assistência ao Parto",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-15",
    "block": 4,
    "title": "Crescimento e Baixa Estatura",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-16",
    "block": 4,
    "title": "Redes de Atenção à Saúde e Níveis de Atenção",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-17",
    "block": 4,
    "title": "Atenção Primária à Saúde",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b04-18",
    "block": 4,
    "title": "Trauma Cranioencefálico",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-01",
    "block": 5,
    "title": "Dor Torácica Não Coronariana",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-02",
    "block": 5,
    "title": "Fisiologia Menstrual",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-03",
    "block": 5,
    "title": "Traumatismo Cranioencefálico e Hipertensão Intracraniana",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-04",
    "block": 5,
    "title": "Associação x Causalidade",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-05",
    "block": 5,
    "title": "Queimaduras",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-06",
    "block": 5,
    "title": "Esteroidogênese",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-07",
    "block": 5,
    "title": "Politrauma, Afogamento",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-08",
    "block": 5,
    "title": "Rastreamentos",
    "area": "Medicina Preventiva",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-09",
    "block": 5,
    "title": "Escroto Agudo",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-10",
    "block": 5,
    "title": "Queimaduras (Pediatria)",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-11",
    "block": 5,
    "title": "Priapismo",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-12",
    "block": 5,
    "title": "Dor Torácica Coronariana",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-13",
    "block": 5,
    "title": "Amenorreia Primária",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-14",
    "block": 5,
    "title": "Diarreia Aguda",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-15",
    "block": 5,
    "title": "Classificação dos Estudos Epidemiológicos",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b05-16",
    "block": 5,
    "title": "Trauma: Encerramento",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-01",
    "block": 6,
    "title": "Gasometria Arterial",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-02",
    "block": 6,
    "title": "Distúrbios do Sódio",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-03",
    "block": 6,
    "title": "Síndrome dos Ovários Policísticos",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-04",
    "block": 6,
    "title": "Infecções de Vias Aéreas Superiores (IVAS)",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-05",
    "block": 6,
    "title": "Estudos Transversais",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-06",
    "block": 6,
    "title": "Cicatrização e Lesões por Pressão",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-07",
    "block": 6,
    "title": "Distúrbios do Potássio",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-08",
    "block": 6,
    "title": "Hiperprolactinemia",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-09",
    "block": 6,
    "title": "COVID",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-10",
    "block": 6,
    "title": "Anestésicos Locais",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-11",
    "block": 6,
    "title": "Reações Alérgicas",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-12",
    "block": 6,
    "title": "Autoinflamatórias",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-13",
    "block": 6,
    "title": "Fios de Sutura",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-14",
    "block": 6,
    "title": "Amenorreia Secundária",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-15",
    "block": 6,
    "title": "Pneumonias (Pediatria)",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-16",
    "block": 6,
    "title": "Bronquiolite e Coqueluche",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-17",
    "block": 6,
    "title": "Estudos Longitudinais: Coorte e Caso-Controle",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-18",
    "block": 6,
    "title": "Abdome Agudo: Introdução",
    "area": "Cirurgia Geral",
    "relevance": "Geral",
    "initialPdfProgress": 0
  },
  {
    "id": "b06-19",
    "block": 6,
    "title": "Apendicite Aguda",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-01",
    "block": 7,
    "title": "Anemias Hemolíticas",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-02",
    "block": 7,
    "title": "Rotura Prematura de Membranas Ovulares",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-03",
    "block": 7,
    "title": "Reanimação Neonatal",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-04",
    "block": 7,
    "title": "Câncer de Esôfago",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-05",
    "block": 7,
    "title": "Oncologia: emergências e cuidados paliativos",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-06",
    "block": 7,
    "title": "Violência Sexual",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-07",
    "block": 7,
    "title": "Icterícia e Colestase Neonatal",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-08",
    "block": 7,
    "title": "Interrupção Legal da Gestação",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-09",
    "block": 7,
    "title": "Antibióticos",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-10",
    "block": 7,
    "title": "Infecções e Gravidez",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-11",
    "block": 7,
    "title": "Infecções Congênitas",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-12",
    "block": 7,
    "title": "História e Princípios do SUS",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b07-13",
    "block": 7,
    "title": "Urgências da Vesícula Biliar",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-01",
    "block": 8,
    "title": "Cefaleias",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-02",
    "block": 8,
    "title": "Grandes Síndromes Geriátricas",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-03",
    "block": 8,
    "title": "Doença Trofoblástica Gestacional",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-04",
    "block": 8,
    "title": "Dermatite Atópica e Lesões Benignas do Recém-Nascido",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-05",
    "block": 8,
    "title": "Pancreatite Aguda",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-06",
    "block": 8,
    "title": "Disfagia e Acalasia",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-07",
    "block": 8,
    "title": "Avaliação Geriátrica Ampla",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-08",
    "block": 8,
    "title": "Doenças hepáticas: CBP, CEP, HAI e Doença de Wilson",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-09",
    "block": 8,
    "title": "Hérnias de Hiato",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-10",
    "block": 8,
    "title": "Avaliação de Enzimas Hepáticas, DHEM e Hepatite Alcoólica",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-11",
    "block": 8,
    "title": "Abscesso Hepático",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-12",
    "block": 8,
    "title": "Abortamento",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-13",
    "block": 8,
    "title": "Gestação Ectópica",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-14",
    "block": 8,
    "title": "Dermatoses e Infecções de Partes Moles",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-15",
    "block": 8,
    "title": "Legislação do SUS I: Leis Orgânicas da Saúde",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b08-16",
    "block": 8,
    "title": "Diverticulite Aguda",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-01",
    "block": 9,
    "title": "Cirrose Hepática II",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-02",
    "block": 9,
    "title": "Derrame Pleural",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-03",
    "block": 9,
    "title": "Outros Sangramentos de Segunda Metade da Gestação",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-04",
    "block": 9,
    "title": "Hemostasia e Distúrbios Hemorrágicos (Pediatria)",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-05",
    "block": 9,
    "title": "Tabagismo",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-06",
    "block": 9,
    "title": "Câncer de Estômago",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-07",
    "block": 9,
    "title": "Coagulação e Hemostasia",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-08",
    "block": 9,
    "title": "Placenta Prévia",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-09",
    "block": 9,
    "title": "Anemia Falciforme",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-10",
    "block": 9,
    "title": "Legislação do SUS II: NOBs, NOAS e Pacto pela Saúde",
    "area": "Medicina Preventiva",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-11",
    "block": 9,
    "title": "Abdome Agudo Perfurativo, Vascular e Hemorrágico",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-12",
    "block": 9,
    "title": "Hemoterapia",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-13",
    "block": 9,
    "title": "Genética",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-14",
    "block": 9,
    "title": "Cirrose Hepática I",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-15",
    "block": 9,
    "title": "Pneumonia: Adquirida na Comunidade",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-16",
    "block": 9,
    "title": "Descolamento Prematuro de Placenta",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-17",
    "block": 9,
    "title": "Anemia Ferropriva e Talassemia",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b09-18",
    "block": 9,
    "title": "Abdome Agudo Obstrutivo",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-01",
    "block": 10,
    "title": "Insuficiência Cardíaca",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-02",
    "block": 10,
    "title": "Doença Pulmonar Obstrutiva Crônica (DPOC)",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-03",
    "block": 10,
    "title": "Cardiopatias Congênitas",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-04",
    "block": 10,
    "title": "Outras Neoplasias Gástricas",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-05",
    "block": 10,
    "title": "Medidas de Associação - Exercícios",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-06",
    "block": 10,
    "title": "BLS e ACLS",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-07",
    "block": 10,
    "title": "Hipertensão Arterial Sistêmica (HAS) (Pediatria)",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-08",
    "block": 10,
    "title": "Legislação do SUS 3: Decreto 7508/11",
    "area": "Medicina Preventiva",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-09",
    "block": 10,
    "title": "Hernioplastia Inguinal",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-10",
    "block": 10,
    "title": "Asma (Clínica Médica)",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-11",
    "block": 10,
    "title": "Miocardite, Síncope, Insuficiência Cardíaca (Pediatria)",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-12",
    "block": 10,
    "title": "Rede de Atenção Psicossocial (RAPS)",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-13",
    "block": 10,
    "title": "Enxertos e Retalhos",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-14",
    "block": 10,
    "title": "HAS: Ambulatorial e Emergências",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-15",
    "block": 10,
    "title": "Síndromes Hipertensivas na Gestação",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-16",
    "block": 10,
    "title": "Sangramento Uterino Anormal",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-17",
    "block": 10,
    "title": "Suporte Avançado de Vida em Pediatria (PALS)",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b10-18",
    "block": 10,
    "title": "Anatomia da Parede Abdominal e Hérnia Inguinal",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-01",
    "block": 11,
    "title": "Emergências Hiperglicêmicas (CAD e EHH)",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-02",
    "block": 11,
    "title": "Endometriose",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-03",
    "block": 11,
    "title": "Arboviroses (Pediatria)",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-04",
    "block": 11,
    "title": "Financiamento do SUS e Planejamento em Saúde",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-05",
    "block": 11,
    "title": "Outras Hérnias",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-06",
    "block": 11,
    "title": "Diabetes: Classificação, Diagnóstico e Meta Terapêutica",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-07",
    "block": 11,
    "title": "Infertilidade",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-08",
    "block": 11,
    "title": "Cetoacidose Diabética (CAD) (Pediatria)",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-09",
    "block": 11,
    "title": "Ética em Pesquisa Clínica",
    "area": "Medicina Preventiva",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-10",
    "block": 11,
    "title": "Hérnias Incisionais e Fechamento de Parede",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-11",
    "block": 11,
    "title": "Hiperglicemia Hospitalar",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-12",
    "block": 11,
    "title": "Síndrome Compartimental Intra-Abdominal",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-13",
    "block": 11,
    "title": "Diabetes: Tratamento",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-14",
    "block": 11,
    "title": "Diabetes na Gestação",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-15",
    "block": 11,
    "title": "Doenças Exantemáticas",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-16",
    "block": 11,
    "title": "Urgências endoscópicas",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b11-17",
    "block": 11,
    "title": "Ensaios Clínicos",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-01",
    "block": 12,
    "title": "Cirurgia Bariátrica",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-02",
    "block": 12,
    "title": "Síndrome Metabólica e Obesidade",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-03",
    "block": 12,
    "title": "Prolapso Genital",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-04",
    "block": 12,
    "title": "Triagens Neonatais",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-05",
    "block": 12,
    "title": "Medicina Baseada em Evidências",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-06",
    "block": 12,
    "title": "Propedêutica em Uroginecologia",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-07",
    "block": 12,
    "title": "Distúrbios Metabólicos Neonatais",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-08",
    "block": 12,
    "title": "Uro-Oncologia",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-09",
    "block": 12,
    "title": "Ingestão e Aspiração de Corpo Estranho e BRUE",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-10",
    "block": 12,
    "title": "Significância Estatística: Valor-p e Intervalo de Confiança",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-11",
    "block": 12,
    "title": "Dislipidemias",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-12",
    "block": 12,
    "title": "Incontinência Urinária",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-13",
    "block": 12,
    "title": "Peçonhentos, Raiva e Tétano",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-14",
    "block": 12,
    "title": "Revisão Sistemática e Metanálise",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b12-15",
    "block": 12,
    "title": "Pré-Operatório",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-01",
    "block": 13,
    "title": "Tuberculose: tratamento",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-02",
    "block": 13,
    "title": "Restrição de Crescimento Intrauterino",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-03",
    "block": 13,
    "title": "Cardiologia na APS",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-04",
    "block": 13,
    "title": "Tuberculose (Pediatria)",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-05",
    "block": 13,
    "title": "Perioperatório: Complicações gerais",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-06",
    "block": 13,
    "title": "Hiperplasia prostática benigna",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-07",
    "block": 13,
    "title": "Vasculites",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-08",
    "block": 13,
    "title": "Gemelaridade",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-09",
    "block": 13,
    "title": "Diabetes no SUS",
    "area": "Medicina Preventiva",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-10",
    "block": 13,
    "title": "Fraturas de face",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-11",
    "block": 13,
    "title": "Sofrimento Fetal Crônico",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-12",
    "block": 13,
    "title": "Paralisia facial",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-13",
    "block": 13,
    "title": "Tuberculose: clínica e diagnóstico",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-14",
    "block": 13,
    "title": "Avaliação de Vitalidade Fetal",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-15",
    "block": 13,
    "title": "Convulsão na Emergência e Convulsão Febril",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-16",
    "block": 13,
    "title": "Estratégia da Saúde da Família",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b13-17",
    "block": 13,
    "title": "REMIT e pós-operatório",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-01",
    "block": 14,
    "title": "Síncope",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-02",
    "block": 14,
    "title": "Doenças Valvares",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-03",
    "block": 14,
    "title": "Cardiopatias na Gravidez",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-04",
    "block": 14,
    "title": "Artrite Idiopática Juvenil",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-05",
    "block": 14,
    "title": "Síndrome Maníaca",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-06",
    "block": 14,
    "title": "Câncer Colorretal e Síndromes Associadas",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-07",
    "block": 14,
    "title": "Meningites & Encefalites (Clínica Médica)",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-08",
    "block": 14,
    "title": "Bradiarritmias",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-09",
    "block": 14,
    "title": "Síndrome Depressiva",
    "area": "Medicina Preventiva",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-10",
    "block": 14,
    "title": "Doenças Orificiais e CEC de Canal Anal",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-11",
    "block": 14,
    "title": "Doenças Neuromusculares e Parkinson",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-12",
    "block": 14,
    "title": "Doenças da Vesícula Biliar",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-13",
    "block": 14,
    "title": "Taquiarritmias - Cardiologia",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-14",
    "block": 14,
    "title": "Anticoncepção",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-15",
    "block": 14,
    "title": "Kawasaki, Vasculite por IgA e Febre Reumática",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-16",
    "block": 14,
    "title": "Meningite e Encefalite (Pediatria)",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b14-17",
    "block": 14,
    "title": "Financiamento da APS",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-01",
    "block": 15,
    "title": "Via aérea, intubação e Ventilação Não Invasiva (VNI)",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-02",
    "block": 15,
    "title": "Choque (Clínica Médica)",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-03",
    "block": 15,
    "title": "Vacinação (Clínica Médica)",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-04",
    "block": 15,
    "title": "Principais Sintomas em Mastologia",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-05",
    "block": 15,
    "title": "Osteomielite e Artrite Séptica",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-06",
    "block": 15,
    "title": "Nódulos hepáticos benignos",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-07",
    "block": 15,
    "title": "Síndrome do Desconforto Respiratório Agudo (SDRA)",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-08",
    "block": 15,
    "title": "Infecções Nosocomiais",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-09",
    "block": 15,
    "title": "Drogas Vasoativas e Sedoanalgesia",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-10",
    "block": 15,
    "title": "Classificação das Lesões Benignas (Mastologia)",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-11",
    "block": 15,
    "title": "HIV (Pediatria)",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-12",
    "block": 15,
    "title": "Ferimento descolante",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-13",
    "block": 15,
    "title": "Ventilação Mecânica",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-14",
    "block": 15,
    "title": "Síndrome Ansiosa",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-15",
    "block": 15,
    "title": "Propedêutica Mamária",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-16",
    "block": 15,
    "title": "Vacinação (Pediatria)",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-17",
    "block": 15,
    "title": "Ortopedia Pediátrica",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-18",
    "block": 15,
    "title": "Ferramentas da APS/ESF",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b15-19",
    "block": 15,
    "title": "Fígado para perdidos",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-01",
    "block": 16,
    "title": "Pediatria Geral",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-02",
    "block": 16,
    "title": "Diarreia Agudas e Colite Pseudomembranosa",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-03",
    "block": 16,
    "title": "Diarreias Crônicas",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-04",
    "block": 16,
    "title": "Colo Curto e Incompetência Istmocervical",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-05",
    "block": 16,
    "title": "Hipotireoidismo (Pediatria)",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-06",
    "block": 16,
    "title": "Carcinoma hepatocelular",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-07",
    "block": 16,
    "title": "Doenças Negligenciadas",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-08",
    "block": 16,
    "title": "Hiperplasia Adrenal Congênita (HAC)",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-09",
    "block": 16,
    "title": "Nutrologia em Pediatria",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-10",
    "block": 16,
    "title": "Aneurisma de Aorta",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-11",
    "block": 16,
    "title": "Doença Inflamatória Intestinal (DII)",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-12",
    "block": 16,
    "title": "Diferenças no Desenvolvimento Sexual",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-13",
    "block": 16,
    "title": "Injúria Renal",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-14",
    "block": 16,
    "title": "Trabalho de Parto Prematuro",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-15",
    "block": 16,
    "title": "Telessaúde e Publicidade Médica",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-16",
    "block": 16,
    "title": "Método Clínico Centrado na Pessoa e Comunicação de Notícias Difíceis",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b16-17",
    "block": 16,
    "title": "Litíase Renal: Pronto-Socorro e Tratamento Cirúrgico",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-01",
    "block": 17,
    "title": "Miopatias Autoimunes Sistêmicas",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-02",
    "block": 17,
    "title": "Glomerulopatias",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-03",
    "block": 17,
    "title": "Puerpério",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-04",
    "block": 17,
    "title": "Fibrose Cística e Diferenciais",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-05",
    "block": 17,
    "title": "Registro de Saúde Orientado por Problemas (ReSOAP)",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-06",
    "block": 17,
    "title": "Adenocarcinoma de pâncreas e tumores periampulares",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-07",
    "block": 17,
    "title": "Osteoporose",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-08",
    "block": 17,
    "title": "Esclerose Sistêmica",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-09",
    "block": 17,
    "title": "Imunodeficiências para o Pediatra",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-10",
    "block": 17,
    "title": "Metástases hepáticas de câncer colorretal",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-11",
    "block": 17,
    "title": "Doença de Sjögren",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-12",
    "block": 17,
    "title": "Lúpus Eritematoso Sistêmico",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-13",
    "block": 17,
    "title": "Intoxicações Exógenas",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-14",
    "block": 17,
    "title": "Hemorragia pós parto",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-15",
    "block": 17,
    "title": "Asma (Pediatria)",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b17-16",
    "block": 17,
    "title": "Vigilância em Saúde",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-01",
    "block": 18,
    "title": "HIV e Doenças Oportunistas",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-02",
    "block": 18,
    "title": "Hipertireoidismo e Tireoidite",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-03",
    "block": 18,
    "title": "Doenças da Vulva e da Vagina",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-04",
    "block": 18,
    "title": "Outras Doenças Neonatais",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-05",
    "block": 18,
    "title": "Trombose venosa profunda",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-06",
    "block": 18,
    "title": "Esclerose Múltipla (EM) e Neuromielite óptica",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-07",
    "block": 18,
    "title": "Sepse Neonatal",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-08",
    "block": 18,
    "title": "Ortopedia",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-09",
    "block": 18,
    "title": "Epilepsia",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-10",
    "block": 18,
    "title": "Nutrição do Pré-Termo",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-11",
    "block": 18,
    "title": "Processo Epidêmico",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-12",
    "block": 18,
    "title": "Abordagem Familiar e Comunitária",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-13",
    "block": 18,
    "title": "Cirurgia Torácica: Pneumotórax",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-14",
    "block": 18,
    "title": "Fisiologia da Tireoide e Hipotireoidismo",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-15",
    "block": 18,
    "title": "Câncer de Colo de Útero - Rastreamento",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-16",
    "block": 18,
    "title": "Câncer de Colo de Útero - Diagnóstico e Tratamento",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-17",
    "block": 18,
    "title": "Desconforto Respiratório Neonatal",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b18-18",
    "block": 18,
    "title": "Síndrome de Fournier",
    "area": "Cirurgia Geral",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-01",
    "block": 19,
    "title": "Doença Pulmonar Intersticial (DPI)",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-02",
    "block": 19,
    "title": "Adrenal",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-03",
    "block": 19,
    "title": "Síndrome de Cushing",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-04",
    "block": 19,
    "title": "Câncer de Mama - Doença Invasiva",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-05",
    "block": 19,
    "title": "Parasitoses Intestinais",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-06",
    "block": 19,
    "title": "Síndrome Psicótica",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-07",
    "block": 19,
    "title": "Oncocirurgia Geral",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-08",
    "block": 19,
    "title": "Distúrbios do Sono",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-09",
    "block": 19,
    "title": "Disfagia, Esofagite Eosinofílica e Acalasias",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-10",
    "block": 19,
    "title": "Isquemia de membros inferiores",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-11",
    "block": 19,
    "title": "Nódulo Pulmonar",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-12",
    "block": 19,
    "title": "Psicofarmacologia",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-13",
    "block": 19,
    "title": "Tromboembolismo Pulmonar",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-14",
    "block": 19,
    "title": "Câncer de Mama - Rastreamento",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-15",
    "block": 19,
    "title": "Câncer de Mama - Fatores de Risco e CDIS",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-16",
    "block": 19,
    "title": "Neoplasias Pediátricas",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b19-17",
    "block": 19,
    "title": "Acidente de Trabalho",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-01",
    "block": 20,
    "title": "Outros Distúrbios Hidroeletrolíticos (Cálcio, Fósforo e Magnésio)",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-02",
    "block": 20,
    "title": "Câncer de Ovário",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-03",
    "block": 20,
    "title": "Sepse Pediátrica",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-04",
    "block": 20,
    "title": "Choque e Drogas Vasoativas (Pediatria)",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-05",
    "block": 20,
    "title": "Pneumoconioses",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-06",
    "block": 20,
    "title": "Trauma Vascular",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-07",
    "block": 20,
    "title": "Câncer de Pulmão",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-08",
    "block": 20,
    "title": "Doença Renal Crônica",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-09",
    "block": 20,
    "title": "Tumores Anexiais",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-10",
    "block": 20,
    "title": "Infecção de Trato Urinário (ITU) (Pediatria)",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-11",
    "block": 20,
    "title": "Saúde Socioecológica: Saúde Planetária, Saúde Única e Saúde Global",
    "area": "Medicina Preventiva",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-12",
    "block": 20,
    "title": "Neoplasias Císticas Pancreáticas",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-13",
    "block": 20,
    "title": "Pancreatite Crônica",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-14",
    "block": 20,
    "title": "Sedoanalgesia e Sequência Rápida de Intubação",
    "area": "Pediatria",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-15",
    "block": 20,
    "title": "Estenose Carotídea",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-16",
    "block": 20,
    "title": "Infecção do Trato Urinário (ITU) (Clínica Médica)",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-17",
    "block": 20,
    "title": "Síndrome Climatérica",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-18",
    "block": 20,
    "title": "Terapia Hormonal",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b20-19",
    "block": 20,
    "title": "Tuberculose e Hanseníase na APS",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-01",
    "block": 21,
    "title": "Eletrocirurgia",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-02",
    "block": 21,
    "title": "Depressão e Delirium no Idoso",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-03",
    "block": 21,
    "title": "Câncer de Endométrio",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-04",
    "block": 21,
    "title": "Uropediatria e Hérnias",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-05",
    "block": 21,
    "title": "Pâncreas e vias biliares: Tumores Neuroendócrinos",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-06",
    "block": 21,
    "title": "Nutrição perioperatória",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-07",
    "block": 21,
    "title": "Outras Intercorrências Clínicas na Gestação",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-08",
    "block": 21,
    "title": "Malformações Congênitas",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-09",
    "block": 21,
    "title": "Videolaparoscopia",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-10",
    "block": 21,
    "title": "Insuficiência Venosa Crônica",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-11",
    "block": 21,
    "title": "Cirurgia Vascular: Síndromes Compressivas",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-12",
    "block": 21,
    "title": "Diagnósticos diferenciais das massas cervicais",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-13",
    "block": 21,
    "title": "Insuficiência Cognitiva: Demências",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-14",
    "block": 21,
    "title": "Hiperplasia Endometrial",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-15",
    "block": 21,
    "title": "Cirurgia Pediátrica no PS",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-16",
    "block": 21,
    "title": "Declaração de Óbito, Atestados e Laudos",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b21-17",
    "block": 21,
    "title": "Atenção à Saúde de Populações Específicas",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-01",
    "block": 22,
    "title": "Doenças Virais e Pandêmicas",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-02",
    "block": 22,
    "title": "Técnicas de Reprodução Assistida",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-03",
    "block": 22,
    "title": "Medicina do Adolescente",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-04",
    "block": 22,
    "title": "Dermatologia na APS",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-05",
    "block": 22,
    "title": "Doenças cirúrgicas do Baço",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-06",
    "block": 22,
    "title": "CEC de Cabeça e Pescoço",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-07",
    "block": 22,
    "title": "Icterícias febris e Febre Maculosa",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-08",
    "block": 22,
    "title": "Cuidado à Saúde LGBTQIAPN+",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-09",
    "block": 22,
    "title": "Tumores do Intestino Delgado",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-10",
    "block": 22,
    "title": "Doenças Traqueais",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-11",
    "block": 22,
    "title": "Intoxicações, Perda Auditiva Induzida por Ruído (PAIRO) e Burnout",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-12",
    "block": 22,
    "title": "Bronquiectasias e Hemoptise",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-13",
    "block": 22,
    "title": "Arboviroses - Clínica Médica",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-14",
    "block": 22,
    "title": "Hepatites Virais",
    "area": "Clínica Médica",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-15",
    "block": 22,
    "title": "Ética em Pediatria",
    "area": "Pediatria",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b22-16",
    "block": 22,
    "title": "Ética Médica",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-01",
    "block": 23,
    "title": "Feocromocitoma",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-02",
    "block": 23,
    "title": "Prolactinomas",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-03",
    "block": 23,
    "title": "Oncohematologia",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-04",
    "block": 23,
    "title": "Cirurgia Ginecológica: Princípios e Complicações",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-05",
    "block": 23,
    "title": "Psiquiatria da Infância e Adolescência",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-06",
    "block": 23,
    "title": "Cisto pilonidal",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-07",
    "block": 23,
    "title": "Transtornos Psiquiátricos na Gestação e Pós parto",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-08",
    "block": 23,
    "title": "Epilepsias na Infância",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-09",
    "block": 23,
    "title": "Mediastino",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-10",
    "block": 23,
    "title": "Hiperaldosteronismo Primário",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-11",
    "block": 23,
    "title": "Emergências Psiquiátricas",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-12",
    "block": 23,
    "title": "Anomalias Congênitas em cabeça e pescoço",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-13",
    "block": 23,
    "title": "Violências e Vulnerabilidade",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b23-14",
    "block": 23,
    "title": "Saúde Privada, Suplementar e Judicialização em Saúde",
    "area": "Medicina Preventiva",
    "relevance": "Diamante",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-01",
    "block": 24,
    "title": "Dermatologia",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-02",
    "block": 24,
    "title": "Medicina Fetal",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-03",
    "block": 24,
    "title": "Otites, Perda Auditiva, Rinossinusites e Epistaxe",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-04",
    "block": 24,
    "title": "Transtornos alimentares, somatoformes e de personalidade",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-05",
    "block": 24,
    "title": "Endoscopia",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-06",
    "block": 24,
    "title": "Cabeça e Pescoço: Tireoide",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-07",
    "block": 24,
    "title": "Rinites e Afecções da Laringe e Faringe",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-08",
    "block": 24,
    "title": "Cabeça e Pescoço: Paratireoide",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b24-09",
    "block": 24,
    "title": "Neurocirurgia",
    "area": "Cirurgia Geral",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b25-01",
    "block": 25,
    "title": "Oftalmologia para o Generalista - parte I",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b25-02",
    "block": 25,
    "title": "Doença Hemolítica Perinatal",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b25-03",
    "block": 25,
    "title": "Oftalmopediatria",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b25-04",
    "block": 25,
    "title": "Saúde do Trabalhador",
    "area": "Medicina Preventiva",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b25-05",
    "block": 25,
    "title": "Anestesiologia",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b25-06",
    "block": 25,
    "title": "Otologia I",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b25-07",
    "block": 25,
    "title": "Otologia II",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b25-08",
    "block": 25,
    "title": "Trombofilias na Gestação e Puerpério",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-01",
    "block": 26,
    "title": "Síndrome Coronariana Crônica",
    "area": "Clínica Médica",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-02",
    "block": 26,
    "title": "Outras Urgências Ginecológicas",
    "area": "Ginecologia e Obstetrícia",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-03",
    "block": 26,
    "title": "Doenças Neuromusculares na Infância",
    "area": "Pediatria",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-04",
    "block": 26,
    "title": "Câncer de Pele Não Melanoma",
    "area": "Cirurgia Geral",
    "relevance": "Alta",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-05",
    "block": 26,
    "title": "Oftalmologia para o Generalista - parte II",
    "area": "Clínica Médica",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-06",
    "block": 26,
    "title": "Malformações do Sistema Nervoso",
    "area": "Pediatria",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-07",
    "block": 26,
    "title": "Cirurgia Cardíaca",
    "area": "Cirurgia Geral",
    "relevance": "Média",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-08",
    "block": 26,
    "title": "Rinologia",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-09",
    "block": 26,
    "title": "Bucofaringolaringologia I",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-10",
    "block": 26,
    "title": "Bucofaringolaringologia II",
    "area": "Clínica Médica",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-11",
    "block": 26,
    "title": "Transtornos Relacionados a Substâncias - Álcool",
    "area": "Medicina Preventiva",
    "relevance": "Baixa",
    "initialPdfProgress": 0
  },
  {
    "id": "b26-12",
    "block": 26,
    "title": "Tromboelastograma",
    "area": "Cirurgia Geral",
    "relevance": "Geral",
    "initialPdfProgress": 0
  }
];

export function getInitialCompletedLessonIds(): string[] {
  return MEDCOF_SCHEDULE.filter((lesson) => lesson.initialPdfProgress >= 80).map(
    (lesson) => lesson.id
  );
}
