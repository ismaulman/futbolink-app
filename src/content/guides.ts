import { EXTRA_GUIDES } from "./guides.extra";

/**
 * Guías de captación (SEO): respuestas completas a lo que la gente busca en Google y en las IA
 * ("cómo trabajar en el fútbol", "cómo conseguir club", "empleo de fisioterapeuta"…).
 * Contenido que no envejece: sin fechas ni cifras que cambien. Hoy en español e italiano.
 * Dirección: /es/guias/{slug} y /it/guide/{slug}.
 */
export type GuideLang = "es" | "it" | "en" | "pt";
export type GuideId = "work-in-football" | "find-a-club" | "physio-jobs" | "coach-jobs" | "find-players" | "player-profile";

export interface GuideContent {
  slug: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: { h2: string; p?: string; items?: string[] }[];
  faq: { q: string; a: string }[];
  /** Texto del cuadro final que lleva a crear la cuenta. */
  cta: string;
}

export const GUIDE_SEGMENT: Record<GuideLang, string> = { es: "guias", it: "guide", en: "guides", pt: "guias" };
export const GUIDE_LANGS: GuideLang[] = ["es", "it", "en", "pt"];
export const GUIDE_IDS: GuideId[] = ["work-in-football", "find-a-club", "physio-jobs", "coach-jobs", "find-players", "player-profile"];

export const GUIDE_UI: Record<GuideLang, { home: string; guides: string; indexTitle: string; indexDesc: string; indexIntro: string; faq: string; cta: string; read: string; related: string; langName: string; siteName: string }> = {
  es: { home: "Inicio", guides: "Guías", indexTitle: "Guías para trabajar en el fútbol y conseguir club | FutboLink", indexDesc: "Guías prácticas para jugadores, staff, clubes y reclutadores: cómo conseguir club, trabajar en el fútbol, buscar jugadores y armar tu perfil.", indexIntro: "Respuestas claras a lo que más se pregunta sobre empleo y oportunidades en el fútbol.", faq: "Preguntas frecuentes", cta: "Crear mi cuenta", read: "Leer la guía", related: "Otras guías", langName: "Español", siteName: "FutboLink" },
  en: { home: "Home", guides: "Guides", indexTitle: "Guides to work in football and find a club | FutboLink", indexDesc: "Practical guides for players, staff, clubs and recruiters: how to find a club, work in football, find players and build your profile.", indexIntro: "Clear answers to the most common questions about football jobs and opportunities.", faq: "Frequently asked questions", cta: "Create my account", read: "Read the guide", related: "More guides", langName: "English", siteName: "FutboLink" },
  pt: { home: "Início", guides: "Guias", indexTitle: "Guias para trabalhar no futebol e conseguir clube | FutboLink", indexDesc: "Guias práticos para jogadores, staff, clubes e recrutadores: como conseguir clube, trabalhar no futebol, procurar jogadores e criar o seu perfil.", indexIntro: "Respostas claras às perguntas mais frequentes sobre emprego e oportunidades no futebol.", faq: "Perguntas frequentes", cta: "Criar a minha conta", read: "Ler o guia", related: "Outros guias", langName: "Português", siteName: "FutboLink" },
  it: { home: "Home", guides: "Guide", indexTitle: "Guide per lavorare nel calcio e trovare squadra | FutboLink", indexDesc: "Guide pratiche per giocatori, staff, club e recruiter: come trovare squadra, lavorare nel calcio, cercare giocatori e creare il tuo profilo.", indexIntro: "Risposte chiare alle domande più frequenti su lavoro e opportunità nel calcio.", faq: "Domande frequenti", cta: "Crea il mio account", read: "Leggi la guida", related: "Altre guide", langName: "Italiano", siteName: "FutboLink" },
};

const BASE_GUIDES: Record<GuideId, Record<"es" | "it", GuideContent>> = {
  "work-in-football": {
    es: {
      slug: "como-trabajar-en-el-futbol",
      title: "Cómo trabajar en el fútbol: puestos además de jugar | FutboLink",
      description: "Guía para trabajar en el fútbol sin ser jugador: puestos en un club, qué se pide en cada uno y cómo empezar a buscar ofertas de empleo.",
      h1: "Cómo trabajar en el fútbol: los puestos que existen además de jugar",
      intro: "Un club necesita mucha más gente que los once que salen a la cancha. Si te preguntás cómo conseguir trabajo en el fútbol, lo primero es saber qué puestos existen, qué se suele pedir en cada uno y dónde se publican las búsquedas.",
      sections: [
        { h2: "Puestos que existen en un club", items: [
          "Cuerpo técnico: director técnico, ayudante, preparador físico y preparador de arqueros.",
          "Área médica: médico, fisioterapeuta o kinesiólogo, nutricionista y psicólogo deportivo.",
          "Análisis y scouting: analista de video, analista de datos y scout o ojeador.",
          "Gestión: director deportivo, coordinador de divisiones juveniles, gerente y responsable de comunicación.",
          "Operaciones: utilero, delegado, encargado de campo y de logística.",
          "Representación: agentes y agencias que asesoran a jugadores y negocian con los clubes.",
        ] },
        { h2: "Cómo empezar a buscar", items: [
          "Elegí el puesto que te interesa y juntá lo que ya tenés: estudios, cursos, clubes donde trabajaste y referencias.",
          "Armá un perfil con tu trayectoria, tu especialidad y cómo contactarte. Los clubes miran el perfil antes de escribir.",
          "Mirá las ofertas publicadas por clubes y agencias y filtrá por país y puesto.",
          "Avisá a tu entorno que buscás: en el fútbol muchas oportunidades llegan por contactos.",
        ] },
        { h2: "Qué suelen mirar los clubes", p: "Formación y habilitaciones propias del puesto, experiencia previa en clubes (aunque sea en categorías juveniles o amateur) y referencias de gente conocida en el ambiente. Para los puestos técnicos, la trayectoria verificable pesa mucho." },
        { h2: "Dónde buscar ofertas", p: "En FutboLink los clubes y las agencias publican búsquedas de jugadores y también de staff: entrenadores, preparadores, fisioterapeutas, analistas y más. Podés ver las ofertas abiertas y postularte desde tu perfil." },
      ],
      faq: [
        { q: "¿Hace falta haber sido jugador para trabajar en el fútbol?", a: "No. Hay muchos puestos, sobre todo en el área médica, el análisis, la gestión y las operaciones, donde lo que cuenta es la formación y la experiencia en ese puesto." },
        { q: "¿Se puede empezar en un club chico?", a: "Sí, y es una vía habitual. Los clubes de categorías bajas y las divisiones juveniles son donde mucha gente suma experiencia y referencias." },
        { q: "¿Dónde veo ofertas de empleo de fútbol?", a: "En la sección de ofertas de FutboLink podés filtrar por país, puesto y tipo de club." },
      ],
      cta: "Creá tu perfil y mirá las ofertas de clubes y agencias.",
    },
    it: {
      slug: "come-lavorare-nel-calcio",
      title: "Come lavorare nel calcio: ruoli oltre a giocare | FutboLink",
      description: "Guida per lavorare nel calcio senza essere un giocatore: i ruoli in un club, cosa si richiede e come iniziare a cercare offerte di lavoro.",
      h1: "Come lavorare nel calcio: i ruoli che esistono oltre a giocare",
      intro: "Un club ha bisogno di molte più persone degli undici che scendono in campo. Se ti chiedi come trovare lavoro nel calcio, la prima cosa è sapere quali ruoli esistono, cosa si richiede di solito e dove vengono pubblicate le ricerche.",
      sections: [
        { h2: "I ruoli presenti in un club", items: [
          "Staff tecnico: allenatore, vice, preparatore atletico e preparatore dei portieri.",
          "Area medica: medico, fisioterapista, nutrizionista e psicologo dello sport.",
          "Analisi e scouting: match analyst, analista di dati e scout.",
          "Gestione: direttore sportivo, responsabile del settore giovanile, direttore generale e addetto alla comunicazione.",
          "Operatività: magazziniere, dirigente accompagnatore, responsabile del campo e della logistica.",
          "Rappresentanza: agenti e agenzie che assistono i giocatori e trattano con i club.",
        ] },
        { h2: "Come iniziare a cercare", items: [
          "Scegli il ruolo che ti interessa e raccogli ciò che hai già: studi, corsi, club in cui hai lavorato e referenze.",
          "Crea un profilo con la tua carriera, la tua specialità e i tuoi contatti. I club guardano il profilo prima di scrivere.",
          "Guarda le offerte pubblicate da club e agenzie e filtra per paese e ruolo.",
          "Fai sapere a chi ti conosce che stai cercando: nel calcio molte opportunità arrivano tramite contatti.",
        ] },
        { h2: "Cosa guardano di solito i club", p: "La formazione e i titoli richiesti dal ruolo, l'esperienza precedente nei club (anche nei settori giovanili o nelle categorie dilettantistiche) e le referenze di persone conosciute nell'ambiente. Per i ruoli tecnici conta molto la carriera verificabile." },
        { h2: "Dove cercare offerte", p: "Su FutboLink club e agenzie pubblicano ricerche di giocatori e anche di staff: allenatori, preparatori, fisioterapisti, analisti e altro. Puoi vedere le offerte aperte e candidarti dal tuo profilo." },
      ],
      faq: [
        { q: "Bisogna essere stati giocatori per lavorare nel calcio?", a: "No. Ci sono molti ruoli, soprattutto nell'area medica, nell'analisi, nella gestione e nell'operatività, dove contano la formazione e l'esperienza in quel ruolo." },
        { q: "Si può iniziare in un club piccolo?", a: "Sì, ed è una strada comune. I club delle categorie basse e i settori giovanili sono il posto dove molti accumulano esperienza e referenze." },
        { q: "Dove trovo le offerte di lavoro nel calcio?", a: "Nella sezione offerte di FutboLink puoi filtrare per paese, ruolo e tipo di club." },
      ],
      cta: "Crea il tuo profilo e guarda le offerte di club e agenzie.",
    },
  },
  "find-a-club": {
    es: {
      slug: "como-conseguir-club-de-futbol",
      title: "Cómo conseguir club de fútbol: guía para jugadores | FutboLink",
      description: "Guía práctica para jugadores que buscan club: cómo armar tu perfil, dónde ver ofertas, cómo contactar clubes y agentes y qué errores evitar.",
      h1: "Cómo conseguir club de fútbol: guía para jugadores",
      intro: "Conseguir club no depende solo del talento: también de que te vean las personas correctas. Esta guía te explica cómo hacerlo paso a paso, tanto si jugás en tu país como si querés probar en el exterior.",
      sections: [
        { h2: "Paso 1: tené tu información lista", items: [
          "Posición principal y secundaria, pie hábil, altura, edad y nacionalidad (si tenés pasaporte europeo, aclaralo).",
          "Trayectoria: clubes, categorías y años. Es lo primero que mira un director deportivo.",
          "Un video corto con tus mejores jugadas y, si podés, un partido completo.",
        ] },
        { h2: "Paso 2: armá un perfil que se pueda mostrar", p: "Un perfil con foto, datos al día, trayectoria y video evita que un club tenga que pedirte todo por mensaje. Cuanto más completo, más fácil es que te contacten." },
        { h2: "Paso 3: encontrá dónde buscan jugadores", items: [
          "Ofertas publicadas por clubes y agencias, filtrando por país, categoría y posición.",
          "Contacto directo con directores deportivos y entrenadores, con un mensaje corto y un link a tu perfil.",
          "Agentes y agencias que arman carteras y presentan jugadores a clubes.",
        ] },
        { h2: "Errores comunes", items: [
          "Mandar el mismo mensaje largo a todos los clubes sin decir qué posición jugás.",
          "No tener video o tenerlo sin identificar quién sos.",
          "Postularte a ofertas que no encajan con tu edad, nivel o posición.",
          "Dar información que no podés demostrar: los clubes verifican.",
        ] },
        { h2: "Jugar en el exterior", p: "Cada país y cada liga tiene sus propias reglas para jugadores extranjeros. Antes de aceptar una propuesta, consultá los requisitos de la federación y de la liga, y desconfiá de quien te pida dinero para conseguirte una prueba." },
      ],
      faq: [
        { q: "¿Cuánto tarda en conseguirse un club?", a: "Depende de la posición, el nivel y la época del año. Lo más útil es tener el perfil listo antes de que se abra el mercado." },
        { q: "¿Necesito un agente?", a: "No es obligatorio, sobre todo en categorías bajas. Muchos jugadores consiguen club por su cuenta con un buen perfil y contactos directos." },
        { q: "¿Puedo postularme a ofertas desde FutboLink?", a: "Sí, desde tu perfil podés ver las ofertas abiertas y postularte. Algunas funciones dependen del plan; los planes los ves dentro de la plataforma." },
      ],
      cta: "Armá tu perfil y mirá las ofertas abiertas.",
    },
    it: {
      slug: "come-trovare-una-squadra-di-calcio",
      title: "Come trovare una squadra di calcio: guida per giocatori | FutboLink",
      description: "Guida pratica per i giocatori in cerca di squadra: come creare il profilo, dove vedere le offerte, come contattare club e agenti e quali errori evitare.",
      h1: "Come trovare una squadra di calcio: guida per giocatori",
      intro: "Trovare squadra non dipende solo dal talento: conta anche che ti vedano le persone giuste. Questa guida ti spiega come fare passo dopo passo, sia che giochi nel tuo paese sia che voglia provare all'estero.",
      sections: [
        { h2: "Passo 1: prepara le tue informazioni", items: [
          "Ruolo principale e secondario, piede, altezza, età e nazionalità (se hai un passaporto europeo, indicalo).",
          "Carriera: club, categorie e anni. È la prima cosa che guarda un direttore sportivo.",
          "Un video breve con le tue migliori giocate e, se puoi, una partita intera.",
        ] },
        { h2: "Passo 2: crea un profilo presentabile", p: "Un profilo con foto, dati aggiornati, carriera e video evita che un club debba chiederti tutto per messaggio. Più è completo, più è facile che ti contattino." },
        { h2: "Passo 3: trova dove cercano giocatori", items: [
          "Offerte pubblicate da club e agenzie, filtrando per paese, categoria e ruolo.",
          "Contatto diretto con direttori sportivi e allenatori, con un messaggio breve e il link al tuo profilo.",
          "Agenti e agenzie che costruiscono portafogli e presentano giocatori ai club.",
        ] },
        { h2: "Errori comuni", items: [
          "Mandare lo stesso messaggio lungo a tutti i club senza dire che ruolo giochi.",
          "Non avere un video o averlo senza che si capisca chi sei.",
          "Candidarti a offerte che non corrispondono a età, livello o ruolo.",
          "Dare informazioni che non puoi dimostrare: i club verificano.",
        ] },
        { h2: "Giocare all'estero", p: "Ogni paese e ogni campionato ha le proprie regole per i giocatori stranieri. Prima di accettare una proposta, informati sui requisiti della federazione e della lega e diffida di chi ti chiede denaro per ottenere un provino." },
      ],
      faq: [
        { q: "Quanto tempo ci vuole per trovare squadra?", a: "Dipende dal ruolo, dal livello e dal periodo dell'anno. La cosa più utile è avere il profilo pronto prima dell'apertura del mercato." },
        { q: "Mi serve un agente?", a: "Non è obbligatorio, soprattutto nelle categorie basse. Molti giocatori trovano squadra da soli con un buon profilo e contatti diretti." },
        { q: "Posso candidarmi alle offerte da FutboLink?", a: "Sì, dal tuo profilo puoi vedere le offerte aperte e candidarti. Alcune funzioni dipendono dal piano; i piani li vedi dentro la piattaforma." },
      ],
      cta: "Crea il tuo profilo e guarda le offerte aperte.",
    },
  },
  "physio-jobs": {
    es: {
      slug: "trabajo-de-fisioterapeuta-en-el-futbol",
      title: "Trabajo de fisioterapeuta y kinesiólogo en el fútbol | FutboLink",
      description: "Cómo conseguir empleo de fisioterapeuta o kinesiólogo en un club de fútbol: qué se pide, cómo armar tu perfil y dónde ver vacantes.",
      h1: "Trabajo de fisioterapeuta o kinesiólogo en el fútbol: cómo conseguirlo",
      intro: "Los clubes de fútbol suman cada vez más profesionales de la salud a su cuerpo técnico. Si sos fisioterapeuta o kinesiólogo y querés trabajar en un club, esta guía te cuenta qué se suele pedir y cómo empezar a buscar vacantes.",
      sections: [
        { h2: "Qué hace un fisioterapeuta o kinesiólogo en un club", items: [
          "Prevención de lesiones y trabajo de readaptación después de una lesión.",
          "Tratamiento antes y después de entrenamientos y partidos.",
          "Seguimiento de la carga de cada jugador junto con el preparador físico y el médico.",
          "Trabajo en equipo con el cuerpo técnico en la vuelta al juego de los lesionados.",
        ] },
        { h2: "Qué suelen pedir los clubes", items: [
          "Título habilitante y, según el país, matrícula o registro profesional.",
          "Formación complementaria en el deporte: rehabilitación deportiva, readaptación y prevención.",
          "Experiencia previa en equipos, aunque sea en divisiones juveniles o en categorías bajas.",
          "Disponibilidad horaria: entrenamientos, partidos y viajes.",
        ] },
        { h2: "Cómo conseguir tu primera oportunidad", items: [
          "Armá un perfil con tu formación, tu especialidad y las experiencias que tengas.",
          "Mirá las ofertas para staff y filtrá por tu país y por el puesto.",
          "Empezá en clubes pequeños o divisiones juveniles para sumar experiencia y referencias.",
          "Hacé contactos con preparadores físicos y entrenadores, que muchas veces recomiendan a su gente.",
        ] },
        { h2: "Dónde ver vacantes", p: "En FutboLink los clubes y las agencias publican búsquedas de cuerpo técnico y staff, incluidos fisioterapeutas y kinesiólogos. Creá tu perfil y filtrá las ofertas por país y puesto." },
      ],
      faq: [
        { q: "¿Se puede trabajar de fisioterapeuta en el fútbol sin experiencia previa en clubes?", a: "Es posible empezar en categorías juveniles o en clubes chicos, donde se suele sumar la primera experiencia." },
        { q: "¿Es lo mismo fisioterapeuta que kinesiólogo?", a: "Según el país se usa un nombre u otro para una profesión parecida. Lo importante es que tu título esté habilitado donde quieras trabajar." },
        { q: "¿Los clubes publican vacantes de staff?", a: "Sí. En FutboLink hay ofertas para jugadores y también para cuerpo técnico y staff." },
      ],
      cta: "Creá tu perfil de staff y mirá las vacantes.",
    },
    it: {
      slug: "lavorare-come-fisioterapista-nel-calcio",
      title: "Lavoro da fisioterapista nel calcio: come trovarlo | FutboLink",
      description: "Come trovare lavoro come fisioterapista in un club di calcio: cosa si richiede, come creare il profilo e dove vedere le offerte.",
      h1: "Lavorare come fisioterapista nel calcio: come trovare un posto",
      intro: "I club di calcio inseriscono sempre più professionisti della salute nel proprio staff. Se sei fisioterapista e vuoi lavorare in un club, questa guida ti spiega cosa si richiede di solito e come iniziare a cercare offerte.",
      sections: [
        { h2: "Cosa fa un fisioterapista in un club", items: [
          "Prevenzione degli infortuni e lavoro di recupero dopo un infortunio.",
          "Trattamenti prima e dopo allenamenti e partite.",
          "Monitoraggio del carico di ogni giocatore insieme al preparatore atletico e al medico.",
          "Lavoro di squadra con lo staff tecnico per il rientro degli infortunati.",
        ] },
        { h2: "Cosa richiedono di solito i club", items: [
          "Laurea abilitante e, a seconda del paese, iscrizione all'albo o registro professionale.",
          "Formazione complementare nello sport: riabilitazione sportiva, recupero e prevenzione.",
          "Esperienza precedente nelle squadre, anche nei settori giovanili o nelle categorie basse.",
          "Disponibilità oraria: allenamenti, partite e trasferte.",
        ] },
        { h2: "Come ottenere la prima opportunità", items: [
          "Crea un profilo con la tua formazione, la tua specialità e le esperienze che hai.",
          "Guarda le offerte per lo staff e filtra per paese e ruolo.",
          "Inizia in club piccoli o nei settori giovanili per accumulare esperienza e referenze.",
          "Costruisci contatti con preparatori atletici e allenatori, che spesso consigliano le persone di cui si fidano.",
        ] },
        { h2: "Dove vedere le offerte", p: "Su FutboLink club e agenzie pubblicano ricerche di staff tecnico e sanitario, compresi i fisioterapisti. Crea il tuo profilo e filtra le offerte per paese e ruolo." },
      ],
      faq: [
        { q: "Si può lavorare come fisioterapista nel calcio senza esperienza nei club?", a: "È possibile iniziare nei settori giovanili o nei club piccoli, dove di solito si accumula la prima esperienza." },
        { q: "I club pubblicano offerte per lo staff?", a: "Sì. Su FutboLink ci sono offerte per giocatori e anche per staff tecnico e sanitario." },
        { q: "Posso vedere le offerte di altri paesi?", a: "Sì, nella sezione offerte puoi filtrare per paese e ruolo." },
      ],
      cta: "Crea il tuo profilo di staff e guarda le offerte.",
    },
  },
  "coach-jobs": {
    es: {
      slug: "como-conseguir-trabajo-de-entrenador-de-futbol",
      title: "Trabajo de entrenador de fútbol: cómo conseguirlo | FutboLink",
      description: "Cómo conseguir trabajo de entrenador de fútbol: títulos y requisitos, cómo armar tu perfil, dónde ver ofertas y cómo presentarte a un club.",
      h1: "Cómo conseguir trabajo de entrenador de fútbol",
      intro: "Hay trabajo para entrenadores en clubes de todos los niveles: primeras, divisiones juveniles, escuelas y academias. Esta guía te explica qué suelen pedir los clubes, cómo presentarte y dónde buscar ofertas de entrenador y de ayudante.",
      sections: [
        { h2: "Qué trabajos existen", items: [
          "Director técnico o entrenador principal de un plantel.",
          "Ayudante de campo, entrenador de juveniles o de escuelas de fútbol.",
          "Entrenador de arqueros y preparador físico.",
          "Coordinador de divisiones juveniles o responsable de metodología.",
        ] },
        { h2: "Qué suelen pedir los clubes", items: [
          "El título o la licencia que habilita a entrenar en esa categoría; cada país y federación tiene su propio sistema.",
          "Experiencia previa dirigiendo equipos, aunque sea en juveniles o en categorías bajas.",
          "Una idea de juego clara y capacidad para explicarla.",
          "Referencias de clubes, jugadores o colegas donde trabajaste.",
        ] },
        { h2: "Cómo presentarte", items: [
          "Armá un perfil con tu título, tu trayectoria como entrenador (clubes, categorías y años) y tu especialidad.",
          "Sumá una breve descripción de tu metodología y de tu forma de trabajar con el plantel.",
          "Agregá datos de contacto y, si tenés, videos de entrenamientos o de partidos.",
        ] },
        { h2: "Dónde buscar ofertas", p: "En FutboLink los clubes y las agencias publican búsquedas de entrenadores, ayudantes y cuerpo técnico. Creá tu perfil de staff y filtrá las ofertas por país y puesto." },
      ],
      faq: [
        { q: "¿Hace falta título para entrenar?", a: "Depende del país, de la federación y de la categoría. Consultá qué licencia pide la liga donde querés trabajar antes de postularte." },
        { q: "¿Se puede empezar entrenando juveniles?", a: "Sí, es una de las vías más comunes para sumar experiencia y referencias." },
        { q: "¿Los clubes publican ofertas de entrenador?", a: "Sí, en FutboLink hay ofertas para cuerpo técnico además de las de jugadores." },
      ],
      cta: "Creá tu perfil de entrenador y mirá las ofertas abiertas.",
    },
    it: {
      slug: "come-trovare-lavoro-come-allenatore-di-calcio",
      title: "Lavoro da allenatore di calcio: come trovarlo | FutboLink",
      description: "Come trovare lavoro come allenatore di calcio: titoli e requisiti, come creare il profilo, dove vedere le offerte e come presentarti a un club.",
      h1: "Come trovare lavoro come allenatore di calcio",
      intro: "C'è lavoro per gli allenatori nei club di ogni livello: prime squadre, settori giovanili, scuole calcio e accademie. Questa guida ti spiega cosa chiedono di solito i club, come presentarti e dove cercare offerte per allenatori e collaboratori.",
      sections: [
        { h2: "Quali lavori esistono", items: [
          "Allenatore o primo allenatore di una rosa.",
          "Vice allenatore, allenatore del settore giovanile o delle scuole calcio.",
          "Allenatore dei portieri e preparatore atletico.",
          "Responsabile del settore giovanile o della metodologia.",
        ] },
        { h2: "Cosa chiedono di solito i club", items: [
          "Il titolo o il patentino che abilita ad allenare in quella categoria; ogni paese e federazione ha il proprio sistema.",
          "Esperienza precedente alla guida di squadre, anche nei giovanili o nelle categorie basse.",
          "Un'idea di gioco chiara e la capacità di spiegarla.",
          "Referenze di club, giocatori o colleghi con cui hai lavorato.",
        ] },
        { h2: "Come presentarti", items: [
          "Crea un profilo con il tuo titolo, la tua carriera da allenatore (club, categorie e anni) e la tua specialità.",
          "Aggiungi una breve descrizione della tua metodologia e del tuo modo di lavorare con la rosa.",
          "Inserisci i contatti e, se li hai, video di allenamenti o partite.",
        ] },
        { h2: "Dove cercare offerte", p: "Su FutboLink club e agenzie pubblicano ricerche di allenatori, collaboratori e staff tecnico. Crea il tuo profilo di staff e filtra le offerte per paese e ruolo." },
      ],
      faq: [
        { q: "Serve il patentino per allenare?", a: "Dipende dal paese, dalla federazione e dalla categoria. Controlla quale titolo richiede il campionato in cui vuoi lavorare prima di candidarti." },
        { q: "Si può iniziare allenando i giovanili?", a: "Sì, è una delle strade più comuni per accumulare esperienza e referenze." },
        { q: "I club pubblicano offerte per allenatori?", a: "Sì, su FutboLink ci sono offerte per lo staff tecnico oltre a quelle per i giocatori." },
      ],
      cta: "Crea il tuo profilo da allenatore e guarda le offerte aperte.",
    },
  },
  "find-players": {
    es: {
      slug: "como-buscar-jugadores-para-tu-club",
      title: "Cómo buscar jugadores para tu club: guía para clubes | FutboLink",
      description: "Guía para directores deportivos y entrenadores: cómo definir qué jugador necesitás, dónde buscar, cómo evaluar candidatos y cerrar una incorporación.",
      h1: "Cómo buscar jugadores para tu club: guía para directores deportivos",
      intro: "Si tu club necesita un jugador, la diferencia entre acertar y perder semanas está en cómo organizás la búsqueda. Estos son los pasos que usan los clubes para encontrar candidatos y decidir con más información.",
      sections: [
        { h2: "1. Definí qué necesitás", items: [
          "Posición y perfil de juego (por ejemplo, un lateral que proyecte o un arquero bueno con los pies).",
          "Rango de edad, nivel competitivo y disponibilidad para sumarse.",
          "Condiciones que ofrecés: tipo de contrato, vivienda, categoría y objetivos del club.",
        ] },
        { h2: "2. Elegí dónde buscar", items: [
          "Tu red de contactos: entrenadores, otros clubes y agentes de confianza.",
          "Plataformas donde los jugadores tienen perfil con trayectoria y video, para comparar sin escribirle a cada uno.",
          "Publicar una búsqueda para que los jugadores interesados se postulen.",
        ] },
        { h2: "3. Evaluá los candidatos", items: [
          "Mirá la trayectoria y la regularidad: cuántos años, en qué clubes y en qué categorías.",
          "Pedí video de partido completo y no solo de jugadas sueltas.",
          "Consultá referencias con alguien que lo conozca.",
          "Verificá los datos importantes (edad, documentación, situación contractual).",
        ] },
        { h2: "4. Organizá y cerrá", p: "Guardá a los candidatos en listas, comparalos y definí con tiempo quién es la primera opción y quién la alternativa. Dejá por escrito lo acordado y revisá las reglas de tu liga y federación antes de inscribir a un jugador, sobre todo si es extranjero." },
      ],
      faq: [
        { q: "¿Cómo busco jugadores si mi club tiene poco presupuesto?", a: "Definir bien el perfil y usar plataformas con filtros ahorra tiempo. Publicar una búsqueda también permite que los jugadores interesados lleguen a vos." },
        { q: "¿Puedo buscar jugadores extranjeros?", a: "Sí, pero antes revisá las reglas de tu liga y federación sobre jugadores extranjeros y la documentación necesaria." },
        { q: "¿Cómo publico una búsqueda en FutboLink?", a: "Creás la cuenta de club, agencia o reclutador y publicás la búsqueda con la posición, el nivel y las condiciones." },
      ],
      cta: "Creá tu cuenta de club y publicá tu búsqueda.",
    },
    it: {
      slug: "come-cercare-giocatori-per-il-tuo-club",
      title: "Come cercare giocatori per il tuo club: guida per club | FutboLink",
      description: "Guida per direttori sportivi e allenatori: come definire il giocatore che ti serve, dove cercare, come valutare i candidati e chiudere un ingaggio.",
      h1: "Come cercare giocatori per il tuo club: guida per direttori sportivi",
      intro: "Se il tuo club ha bisogno di un giocatore, la differenza tra centrare l'obiettivo e perdere settimane sta in come organizzi la ricerca. Questi sono i passi che usano i club per trovare candidati e decidere con più informazioni.",
      sections: [
        { h2: "1. Definisci cosa ti serve", items: [
          "Ruolo e profilo di gioco (per esempio un terzino che spinga o un portiere bravo con i piedi).",
          "Fascia d'età, livello competitivo e disponibilità ad aggregarsi.",
          "Condizioni che offri: tipo di contratto, alloggio, categoria e obiettivi del club.",
        ] },
        { h2: "2. Scegli dove cercare", items: [
          "La tua rete di contatti: allenatori, altri club e agenti di fiducia.",
          "Piattaforme in cui i giocatori hanno un profilo con carriera e video, per confrontare senza scrivere a ciascuno.",
          "Pubblicare una ricerca perché i giocatori interessati si candidino.",
        ] },
        { h2: "3. Valuta i candidati", items: [
          "Guarda la carriera e la continuità: quanti anni, in quali club e in quali categorie.",
          "Chiedi il video di una partita intera e non solo di azioni isolate.",
          "Chiedi referenze a chi lo conosce.",
          "Verifica i dati importanti (età, documenti, situazione contrattuale).",
        ] },
        { h2: "4. Organizza e chiudi", p: "Salva i candidati in liste, confrontali e stabilisci per tempo chi è la prima scelta e chi l'alternativa. Metti per iscritto quanto concordato e controlla le regole della tua lega e federazione prima di tesserare un giocatore, soprattutto se straniero." },
      ],
      faq: [
        { q: "Come cerco giocatori se il mio club ha poco budget?", a: "Definire bene il profilo e usare piattaforme con filtri fa risparmiare tempo. Pubblicare una ricerca permette anche ai giocatori interessati di arrivare a te." },
        { q: "Posso cercare giocatori stranieri?", a: "Sì, ma prima controlla le regole della tua lega e federazione sui giocatori stranieri e i documenti necessari." },
        { q: "Come pubblico una ricerca su FutboLink?", a: "Crei l'account di club, agenzia o recruiter e pubblichi la ricerca con ruolo, livello e condizioni." },
      ],
      cta: "Crea il tuo account di club e pubblica la tua ricerca.",
    },
  },
  "player-profile": {
    es: {
      slug: "como-armar-el-perfil-de-futbolista",
      title: "Cómo armar el perfil de futbolista para que un club te contacte | FutboLink",
      description: "Qué datos, fotos y video poner en tu perfil de futbolista para que clubes y agentes te contacten: lista de verificación paso a paso.",
      h1: "Cómo armar el perfil de futbolista para que un club te contacte",
      intro: "Un club o un agente suele mirar tu perfil durante unos pocos minutos. Si ahí encuentra rápido quién sos, cómo jugás y cómo contactarte, es mucho más probable que te escriba. Esta es la lista de lo que conviene incluir.",
      sections: [
        { h2: "Datos básicos", items: [
          "Nombre completo, fecha de nacimiento, nacionalidad y, si tenés, pasaporte europeo.",
          "Altura, peso, pie hábil y posición principal y secundaria.",
          "País donde vivís y países donde estarías dispuesto a jugar.",
        ] },
        { h2: "Foto y video", items: [
          "Una foto clara de frente, sin filtros y con buena luz.",
          "Un video corto (de 2 a 4 minutos) con tus mejores jugadas, donde se te identifique desde el inicio.",
          "Si podés, un partido completo para que el club vea tu rendimiento real.",
        ] },
        { h2: "Trayectoria", p: "Listá cada club con la categoría y los años. Una trayectoria ordenada y verdadera da confianza; los clubes suelen verificar." },
        { h2: "Contacto y disponibilidad", items: [
          "Un medio de contacto que revises todos los días.",
          "Indicá si estás libre o con contrato, y desde cuándo podés sumarte.",
          "Si tenés agente, aclaralo y cómo contactarlo.",
        ] },
        { h2: "Errores que conviene evitar", items: [
          "Datos desactualizados o inflados.",
          "Videos sin identificar al jugador o con jugadas de hace años.",
          "Perfil sin foto o con la foto de otra persona.",
        ] },
      ],
      faq: [
        { q: "¿Qué tan largo tiene que ser el video?", a: "Entre 2 y 4 minutos suele ser suficiente, con lo mejor al principio y el jugador bien identificado." },
        { q: "¿Se puede verificar el perfil?", a: "Sí, en FutboLink podés verificar tu perfil; el ícono de verificado da más confianza a quien lo mira." },
        { q: "¿Cada cuánto conviene actualizarlo?", a: "Al final de cada temporada y cada vez que cambies de club o sumes un video nuevo." },
      ],
      cta: "Creá tu perfil y mostrale tu trayectoria a los clubes.",
    },
    it: {
      slug: "come-creare-il-profilo-da-calciatore",
      title: "Come creare il profilo da calciatore per i club | FutboLink",
      description: "Quali dati, foto e video mettere nel profilo da calciatore per essere contattato da club e agenti: lista di controllo passo dopo passo.",
      h1: "Come creare il profilo da calciatore per farti contattare dai club",
      intro: "Un club o un agente guarda il tuo profilo per pochi minuti. Se trova subito chi sei, come giochi e come contattarti, è molto più probabile che ti scriva. Ecco la lista di cosa conviene includere.",
      sections: [
        { h2: "Dati di base", items: [
          "Nome completo, data di nascita, nazionalità e, se ce l'hai, passaporto europeo.",
          "Altezza, peso, piede preferito e ruolo principale e secondario.",
          "Paese in cui vivi e paesi in cui saresti disposto a giocare.",
        ] },
        { h2: "Foto e video", items: [
          "Una foto chiara frontale, senza filtri e con buona luce.",
          "Un video breve (da 2 a 4 minuti) con le tue migliori giocate, dove sia chiaro fin dall'inizio chi sei.",
          "Se puoi, una partita intera perché il club veda il tuo rendimento reale.",
        ] },
        { h2: "Carriera", p: "Elenca ogni club con categoria e anni. Una carriera ordinata e veritiera dà fiducia; i club di solito verificano." },
        { h2: "Contatto e disponibilità", items: [
          "Un recapito che controlli ogni giorno.",
          "Indica se sei svincolato o sotto contratto e da quando puoi aggregarti.",
          "Se hai un agente, specificalo e come contattarlo.",
        ] },
        { h2: "Errori da evitare", items: [
          "Dati non aggiornati o gonfiati.",
          "Video in cui non si capisce chi è il giocatore o con giocate di anni fa.",
          "Profilo senza foto o con la foto di un'altra persona.",
        ] },
      ],
      faq: [
        { q: "Quanto deve durare il video?", a: "Tra 2 e 4 minuti di solito basta, con il meglio all'inizio e il giocatore ben identificato." },
        { q: "Si può verificare il profilo?", a: "Sì, su FutboLink puoi verificare il tuo profilo; l'icona di verificato dà più fiducia a chi lo guarda." },
        { q: "Ogni quanto conviene aggiornarlo?", a: "A fine stagione e ogni volta che cambi club o aggiungi un nuovo video." },
      ],
      cta: "Crea il tuo profilo e mostra la tua carriera ai club.",
    },
  },
};

export const GUIDES: Record<GuideId, Record<GuideLang, GuideContent>> = Object.fromEntries(
  GUIDE_IDS.map((id) => [id, { ...BASE_GUIDES[id], ...EXTRA_GUIDES[id] }]),
) as Record<GuideId, Record<GuideLang, GuideContent>>;

export function guideUrl(lang: GuideLang, id: GuideId): string {
  return `https://www.futbolink.net/${lang}/${GUIDE_SEGMENT[lang]}/${GUIDES[id][lang].slug}`;
}
export function guideIndexUrl(lang: GuideLang): string {
  return `https://www.futbolink.net/${lang}/${GUIDE_SEGMENT[lang]}`;
}
export function findGuide(lang: string, slug: string): { id: GuideId; lang: GuideLang; content: GuideContent } | null {
  if (!GUIDE_LANGS.includes(lang as GuideLang)) return null;
  for (const id of GUIDE_IDS) {
    const c = GUIDES[id][lang as GuideLang];
    if (c.slug === slug) return { id, lang: lang as GuideLang, content: c };
  }
  return null;
}
