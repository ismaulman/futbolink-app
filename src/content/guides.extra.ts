import type { GuideContent, GuideId } from "./guides";

/** Guías en inglés y portugués (mismas guías que en es/it, escritas para esas búsquedas). */
export const EXTRA_GUIDES: Record<GuideId, { en: GuideContent; pt: GuideContent }> = {
  "work-in-football": {
    en: {
      slug: "how-to-work-in-football",
      title: "How to work in football: jobs besides playing | FutboLink",
      description: "A guide to working in football without being a player: the roles in a club, what each one asks for and how to start looking for football jobs.",
      h1: "How to work in football: the jobs that exist besides playing",
      intro: "A club needs far more people than the eleven who step onto the pitch. If you are wondering how to get a job in football, start by knowing which roles exist, what each one usually asks for and where searches are posted.",
      sections: [
        { h2: "Roles in a club", items: [
          "Coaching staff: head coach, assistant coach, fitness coach and goalkeeper coach.",
          "Medical area: doctor, physiotherapist, nutritionist and sports psychologist.",
          "Analysis and scouting: video analyst, data analyst and scout.",
          "Management: sporting director, youth academy coordinator, general manager and communications.",
          "Operations: kit manager, team delegate, groundsman and logistics.",
          "Representation: agents and agencies that advise players and negotiate with clubs.",
        ] },
        { h2: "How to start looking", items: [
          "Choose the role you want and gather what you already have: studies, courses, clubs you worked at and references.",
          "Build a profile with your career, your specialty and how to contact you. Clubs look at the profile before they write.",
          "Browse the offers posted by clubs and agencies and filter by country and role.",
          "Let people around you know you are looking: in football many opportunities come through contacts.",
        ] },
        { h2: "What clubs usually look at", p: "The training and qualifications that the role requires, previous experience at clubs (even in youth or amateur categories) and references from people known in the game. For technical roles, a verifiable career carries a lot of weight." },
        { h2: "Where to find offers", p: "On FutboLink clubs and agencies post searches for players and also for staff: coaches, fitness coaches, physiotherapists, analysts and more. You can see open offers and apply from your profile." },
      ],
      faq: [
        { q: "Do you need to have been a player to work in football?", a: "No. There are many roles, especially in the medical area, analysis, management and operations, where training and experience in that role are what count." },
        { q: "Can you start at a small club?", a: "Yes, and it is a common route. Lower-division clubs and youth academies are where many people build experience and references." },
        { q: "Where can I see football job offers?", a: "In the offers section of FutboLink you can filter by country, role and type of club." },
      ],
      cta: "Create your profile and browse offers from clubs and agencies.",
    },
    pt: {
      slug: "como-trabalhar-no-futebol",
      title: "Como trabalhar no futebol: funções além de jogar | FutboLink",
      description: "Guia para trabalhar no futebol sem ser jogador: as funções num clube, o que se pede em cada uma e como começar a procurar ofertas de emprego.",
      h1: "Como trabalhar no futebol: as funções que existem além de jogar",
      intro: "Um clube precisa de muito mais gente do que os onze que entram em campo. Se se pergunta como conseguir emprego no futebol, o primeiro passo é saber que funções existem, o que se costuma pedir em cada uma e onde se publicam as procuras.",
      sections: [
        { h2: "Funções num clube", items: [
          "Equipa técnica: treinador principal, adjunto, preparador físico e treinador de guarda-redes.",
          "Área médica: médico, fisioterapeuta, nutricionista e psicólogo desportivo.",
          "Análise e scouting: analista de vídeo, analista de dados e scout.",
          "Gestão: diretor desportivo, coordenador de formação, diretor-geral e responsável de comunicação.",
          "Operações: roupeiro, delegado, responsável de campo e logística.",
          "Representação: agentes e agências que aconselham jogadores e negoceiam com os clubes.",
        ] },
        { h2: "Como começar a procurar", items: [
          "Escolha a função que lhe interessa e junte o que já tem: estudos, cursos, clubes onde trabalhou e referências.",
          "Crie um perfil com a sua carreira, a sua especialidade e como contactá-lo. Os clubes veem o perfil antes de escrever.",
          "Veja as ofertas publicadas por clubes e agências e filtre por país e função.",
          "Avise quem o rodeia de que está à procura: no futebol muitas oportunidades chegam por contactos.",
        ] },
        { h2: "O que os clubes costumam avaliar", p: "A formação e as habilitações próprias da função, a experiência anterior em clubes (mesmo na formação ou em escalões amadores) e as referências de pessoas conhecidas no meio. Nas funções técnicas, uma carreira verificável pesa muito." },
        { h2: "Onde procurar ofertas", p: "Na FutboLink, clubes e agências publicam procuras de jogadores e também de staff: treinadores, preparadores físicos, fisioterapeutas, analistas e mais. Pode ver as ofertas abertas e candidatar-se a partir do seu perfil." },
      ],
      faq: [
        { q: "É preciso ter sido jogador para trabalhar no futebol?", a: "Não. Há muitas funções, sobretudo na área médica, na análise, na gestão e nas operações, onde contam a formação e a experiência nessa função." },
        { q: "Pode-se começar num clube pequeno?", a: "Sim, e é um caminho habitual. Os clubes de escalões baixos e a formação são onde muita gente ganha experiência e referências." },
        { q: "Onde vejo ofertas de emprego no futebol?", a: "Na secção de ofertas da FutboLink pode filtrar por país, função e tipo de clube." },
      ],
      cta: "Crie o seu perfil e veja as ofertas de clubes e agências.",
    },
  },
  "find-a-club": {
    en: {
      slug: "how-to-find-a-football-club",
      title: "How to find a football club: a guide for players | FutboLink",
      description: "A practical guide for players looking for a club: how to build your profile, where to see offers, how to contact clubs and agents and which mistakes to avoid.",
      h1: "How to find a football club: a guide for players",
      intro: "Finding a club does not depend on talent alone: it also depends on the right people seeing you. This guide explains how to do it step by step, whether you play in your own country or want to try abroad.",
      sections: [
        { h2: "Step 1: get your information ready", items: [
          "Main and secondary position, preferred foot, height, age and nationality (if you hold a European passport, say so).",
          "Career: clubs, categories and years. It is the first thing a sporting director looks at.",
          "A short video with your best plays and, if you can, a full match.",
        ] },
        { h2: "Step 2: build a profile you can show", p: "A profile with a photo, up-to-date data, career and video saves a club from having to ask you for everything by message. The more complete it is, the easier it is for them to contact you." },
        { h2: "Step 3: find where players are being sought", items: [
          "Offers posted by clubs and agencies, filtering by country, category and position.",
          "Direct contact with sporting directors and coaches, with a short message and a link to your profile.",
          "Agents and agencies that build rosters and present players to clubs.",
        ] },
        { h2: "Common mistakes", items: [
          "Sending the same long message to every club without saying which position you play.",
          "Having no video, or a video where it is not clear who you are.",
          "Applying to offers that do not match your age, level or position.",
          "Giving information you cannot prove: clubs check.",
        ] },
        { h2: "Playing abroad", p: "Each country and league has its own rules for foreign players. Before accepting a proposal, check the requirements of the federation and the league, and be wary of anyone who asks you for money to get you a trial." },
      ],
      faq: [
        { q: "How long does it take to find a club?", a: "It depends on the position, the level and the time of year. The most useful thing is to have your profile ready before the transfer window opens." },
        { q: "Do I need an agent?", a: "It is not required, especially in lower categories. Many players find a club on their own with a good profile and direct contacts." },
        { q: "Can I apply to offers on FutboLink?", a: "Yes, from your profile you can see open offers and apply. Some features depend on the plan; you can see the plans inside the platform." },
      ],
      cta: "Build your profile and browse open offers.",
    },
    pt: {
      slug: "como-conseguir-clube-de-futebol",
      title: "Como conseguir clube de futebol: guia para jogadores | FutboLink",
      description: "Guia prático para jogadores à procura de clube: como criar o perfil, onde ver ofertas, como contactar clubes e agentes e que erros evitar.",
      h1: "Como conseguir clube de futebol: guia para jogadores",
      intro: "Conseguir clube não depende só do talento: também depende de que as pessoas certas o vejam. Este guia explica como fazê-lo passo a passo, quer jogue no seu país quer queira tentar no estrangeiro.",
      sections: [
        { h2: "Passo 1: tenha a sua informação pronta", items: [
          "Posição principal e secundária, pé preferencial, altura, idade e nacionalidade (se tem passaporte europeu, indique-o).",
          "Carreira: clubes, escalões e anos. É a primeira coisa que um diretor desportivo vê.",
          "Um vídeo curto com as suas melhores jogadas e, se puder, um jogo completo.",
        ] },
        { h2: "Passo 2: crie um perfil que se possa mostrar", p: "Um perfil com foto, dados atualizados, carreira e vídeo evita que um clube tenha de lhe pedir tudo por mensagem. Quanto mais completo, mais fácil é que o contactem." },
        { h2: "Passo 3: encontre onde procuram jogadores", items: [
          "Ofertas publicadas por clubes e agências, filtrando por país, escalão e posição.",
          "Contacto direto com diretores desportivos e treinadores, com uma mensagem curta e o link do seu perfil.",
          "Agentes e agências que montam carteiras e apresentam jogadores a clubes.",
        ] },
        { h2: "Erros comuns", items: [
          "Enviar a mesma mensagem longa a todos os clubes sem dizer que posição joga.",
          "Não ter vídeo, ou tê-lo sem que se perceba quem é.",
          "Candidatar-se a ofertas que não correspondem à sua idade, nível ou posição.",
          "Dar informação que não pode provar: os clubes verificam.",
        ] },
        { h2: "Jogar no estrangeiro", p: "Cada país e cada liga tem as suas regras para jogadores estrangeiros. Antes de aceitar uma proposta, informe-se sobre os requisitos da federação e da liga e desconfie de quem lhe peça dinheiro para conseguir um treino de captação." },
      ],
      faq: [
        { q: "Quanto tempo demora a conseguir clube?", a: "Depende da posição, do nível e da época do ano. O mais útil é ter o perfil pronto antes de o mercado abrir." },
        { q: "Preciso de um agente?", a: "Não é obrigatório, sobretudo em escalões baixos. Muitos jogadores conseguem clube por conta própria com um bom perfil e contactos diretos." },
        { q: "Posso candidatar-me a ofertas na FutboLink?", a: "Sim, a partir do seu perfil pode ver as ofertas abertas e candidatar-se. Algumas funções dependem do plano; os planos vê-os dentro da plataforma." },
      ],
      cta: "Crie o seu perfil e veja as ofertas abertas.",
    },
  },
  "physio-jobs": {
    en: {
      slug: "physiotherapist-jobs-in-football",
      title: "Physiotherapist jobs in football: how to get one | FutboLink",
      description: "How to get a job as a physiotherapist at a football club: what clubs ask for, how to build your profile and where to see vacancies.",
      h1: "Physiotherapist jobs in football: how to get one",
      intro: "Football clubs are adding more and more health professionals to their staff. If you are a physiotherapist and want to work at a club, this guide explains what is usually asked and how to start looking for vacancies.",
      sections: [
        { h2: "What a physiotherapist does at a club", items: [
          "Injury prevention and rehabilitation work after an injury.",
          "Treatment before and after training sessions and matches.",
          "Monitoring each player's workload together with the fitness coach and the doctor.",
          "Teamwork with the coaching staff on the return to play of injured players.",
        ] },
        { h2: "What clubs usually ask for", items: [
          "A qualifying degree and, depending on the country, a licence or professional registration.",
          "Additional training in sport: sports rehabilitation, return to play and prevention.",
          "Previous experience with teams, even in youth or lower-division sides.",
          "Availability: training sessions, matches and travel.",
        ] },
        { h2: "How to get your first opportunity", items: [
          "Build a profile with your training, your specialty and the experience you have.",
          "Browse staff offers and filter by your country and role.",
          "Start at small clubs or youth academies to gain experience and references.",
          "Build contacts with fitness coaches and coaches, who often recommend people they trust.",
        ] },
        { h2: "Where to see vacancies", p: "On FutboLink clubs and agencies post searches for coaching and medical staff, including physiotherapists. Create your profile and filter offers by country and role." },
      ],
      faq: [
        { q: "Can you work as a football physiotherapist without previous club experience?", a: "You can start in youth categories or small clubs, where people usually gain their first experience." },
        { q: "Do clubs post staff vacancies?", a: "Yes. FutboLink has offers for players and also for coaching and medical staff." },
        { q: "Can I see offers from other countries?", a: "Yes, in the offers section you can filter by country and role." },
      ],
      cta: "Create your staff profile and browse vacancies.",
    },
    pt: {
      slug: "emprego-de-fisioterapeuta-no-futebol",
      title: "Emprego de fisioterapeuta no futebol: como conseguir | FutboLink",
      description: "Como conseguir emprego de fisioterapeuta num clube de futebol: o que se pede, como criar o perfil e onde ver vagas.",
      h1: "Emprego de fisioterapeuta no futebol: como conseguir",
      intro: "Os clubes de futebol integram cada vez mais profissionais de saúde na sua equipa. Se é fisioterapeuta e quer trabalhar num clube, este guia explica o que se costuma pedir e como começar a procurar vagas.",
      sections: [
        { h2: "O que faz um fisioterapeuta num clube", items: [
          "Prevenção de lesões e trabalho de recuperação depois de uma lesão.",
          "Tratamento antes e depois de treinos e jogos.",
          "Acompanhamento da carga de cada jogador em conjunto com o preparador físico e o médico.",
          "Trabalho em equipa com a equipa técnica no regresso à competição dos lesionados.",
        ] },
        { h2: "O que os clubes costumam pedir", items: [
          "Licenciatura habilitante e, consoante o país, cédula ou registo profissional.",
          "Formação complementar no desporto: reabilitação desportiva, recuperação e prevenção.",
          "Experiência anterior em equipas, mesmo na formação ou em escalões baixos.",
          "Disponibilidade horária: treinos, jogos e deslocações.",
        ] },
        { h2: "Como conseguir a primeira oportunidade", items: [
          "Crie um perfil com a sua formação, a sua especialidade e as experiências que tem.",
          "Veja as ofertas para staff e filtre pelo seu país e função.",
          "Comece em clubes pequenos ou na formação para ganhar experiência e referências.",
          "Construa contactos com preparadores físicos e treinadores, que muitas vezes recomendam quem conhecem.",
        ] },
        { h2: "Onde ver vagas", p: "Na FutboLink, clubes e agências publicam procuras de equipa técnica e staff médico, incluindo fisioterapeutas. Crie o seu perfil e filtre as ofertas por país e função." },
      ],
      faq: [
        { q: "Pode trabalhar-se como fisioterapeuta no futebol sem experiência em clubes?", a: "É possível começar na formação ou em clubes pequenos, onde normalmente se ganha a primeira experiência." },
        { q: "Os clubes publicam vagas de staff?", a: "Sim. Na FutboLink há ofertas para jogadores e também para equipa técnica e staff médico." },
        { q: "Posso ver ofertas de outros países?", a: "Sim, na secção de ofertas pode filtrar por país e função." },
      ],
      cta: "Crie o seu perfil de staff e veja as vagas.",
    },
  },
  "coach-jobs": {
    en: {
      slug: "how-to-get-a-football-coaching-job",
      title: "Football coaching jobs: how to get one | FutboLink",
      description: "How to get a job as a football coach: qualifications and requirements, how to build your profile, where to see vacancies and how to present yourself to a club.",
      h1: "How to get a football coaching job",
      intro: "There are jobs for coaches at clubs of every level: first teams, youth sides, schools and academies. This guide explains what clubs usually ask for, how to present yourself and where to look for coach and assistant vacancies.",
      sections: [
        { h2: "What jobs exist", items: [
          "Head coach or manager of a squad.",
          "Assistant coach, youth coach or coach at a football school.",
          "Goalkeeper coach and fitness coach.",
          "Youth academy coordinator or head of methodology.",
        ] },
        { h2: "What clubs usually ask for", items: [
          "The qualification or licence that allows you to coach in that category; each country and federation has its own system.",
          "Previous experience running teams, even in youth or lower divisions.",
          "A clear playing idea and the ability to explain it.",
          "References from clubs, players or colleagues you worked with.",
        ] },
        { h2: "How to present yourself", items: [
          "Build a profile with your qualification, your coaching career (clubs, categories and years) and your specialty.",
          "Add a short description of your methodology and how you work with a squad.",
          "Include contact details and, if you have them, videos of training sessions or matches.",
        ] },
        { h2: "Where to look for offers", p: "On FutboLink clubs and agencies post searches for coaches, assistants and coaching staff. Create your staff profile and filter offers by country and role." },
      ],
      faq: [
        { q: "Do you need a licence to coach?", a: "It depends on the country, the federation and the category. Check which licence the league where you want to work requires before applying." },
        { q: "Can you start by coaching youth teams?", a: "Yes, it is one of the most common ways to gain experience and references." },
        { q: "Do clubs post coaching offers?", a: "Yes, FutboLink has offers for coaching staff as well as for players." },
      ],
      cta: "Create your coach profile and browse open offers.",
    },
    pt: {
      slug: "como-conseguir-emprego-de-treinador-de-futebol",
      title: "Emprego de treinador de futebol: como conseguir | FutboLink",
      description: "Como conseguir emprego de treinador de futebol: habilitações e requisitos, como criar o perfil, onde ver vagas e como se apresentar a um clube.",
      h1: "Como conseguir emprego de treinador de futebol",
      intro: "Há trabalho para treinadores em clubes de todos os níveis: equipas principais, formação, escolas e academias. Este guia explica o que os clubes costumam pedir, como se apresentar e onde procurar vagas de treinador e de adjunto.",
      sections: [
        { h2: "Que empregos existem", items: [
          "Treinador principal de um plantel.",
          "Treinador adjunto, treinador de formação ou de escolas de futebol.",
          "Treinador de guarda-redes e preparador físico.",
          "Coordenador de formação ou responsável de metodologia.",
        ] },
        { h2: "O que os clubes costumam pedir", items: [
          "O curso ou a licença que habilita a treinar nesse escalão; cada país e federação tem o seu sistema.",
          "Experiência anterior a dirigir equipas, mesmo na formação ou em escalões baixos.",
          "Uma ideia de jogo clara e a capacidade de a explicar.",
          "Referências de clubes, jogadores ou colegas com quem trabalhou.",
        ] },
        { h2: "Como se apresentar", items: [
          "Crie um perfil com a sua habilitação, a sua carreira de treinador (clubes, escalões e anos) e a sua especialidade.",
          "Junte uma breve descrição da sua metodologia e da sua forma de trabalhar com o plantel.",
          "Inclua contactos e, se tiver, vídeos de treinos ou jogos.",
        ] },
        { h2: "Onde procurar ofertas", p: "Na FutboLink, clubes e agências publicam procuras de treinadores, adjuntos e equipa técnica. Crie o seu perfil de staff e filtre as ofertas por país e função." },
      ],
      faq: [
        { q: "É preciso licença para treinar?", a: "Depende do país, da federação e do escalão. Informe-se sobre a licença que a liga onde quer trabalhar exige antes de se candidatar." },
        { q: "Pode começar-se a treinar a formação?", a: "Sim, é um dos caminhos mais comuns para ganhar experiência e referências." },
        { q: "Os clubes publicam ofertas de treinador?", a: "Sim, na FutboLink há ofertas para equipa técnica além das de jogadores." },
      ],
      cta: "Crie o seu perfil de treinador e veja as ofertas abertas.",
    },
  },
  "find-players": {
    en: {
      slug: "how-to-find-players-for-your-club",
      title: "How to find players for your club: a guide for clubs | FutboLink",
      description: "A guide for sporting directors and coaches: how to define the player you need, where to look, how to assess candidates and close a signing.",
      h1: "How to find players for your club: a guide for sporting directors",
      intro: "If your club needs a player, the difference between getting it right and losing weeks lies in how you organise the search. These are the steps clubs use to find candidates and decide with more information.",
      sections: [
        { h2: "1. Define what you need", items: [
          "Position and style of play (for example, an attacking full-back or a goalkeeper who is good with his feet).",
          "Age range, competitive level and availability to join.",
          "Conditions you offer: type of contract, housing, category and the club's objectives.",
        ] },
        { h2: "2. Choose where to look", items: [
          "Your network of contacts: coaches, other clubs and trusted agents.",
          "Platforms where players have a profile with career and video, so you can compare without writing to each one.",
          "Posting a search so interested players apply.",
        ] },
        { h2: "3. Assess candidates", items: [
          "Look at career and consistency: how many years, at which clubs and in which categories.",
          "Ask for video of a full match, not just isolated plays.",
          "Ask for references from someone who knows him.",
          "Check the important data (age, documents, contractual situation).",
        ] },
        { h2: "4. Organise and close", p: "Save candidates in lists, compare them and decide in time who is the first choice and who is the alternative. Put what was agreed in writing and check the rules of your league and federation before registering a player, especially a foreign one." },
      ],
      faq: [
        { q: "How do I find players if my club has a small budget?", a: "Defining the profile well and using platforms with filters saves time. Posting a search also lets interested players come to you." },
        { q: "Can I look for foreign players?", a: "Yes, but first check your league's and federation's rules on foreign players and the documentation needed." },
        { q: "How do I post a search on FutboLink?", a: "You create a club, agency or recruiter account and post the search with the position, level and conditions." },
      ],
      cta: "Create your club account and post your search.",
    },
    pt: {
      slug: "como-procurar-jogadores-para-o-seu-clube",
      title: "Como procurar jogadores para o seu clube: guia para clubes | FutboLink",
      description: "Guia para diretores desportivos e treinadores: como definir o jogador de que precisa, onde procurar, como avaliar candidatos e fechar uma contratação.",
      h1: "Como procurar jogadores para o seu clube: guia para diretores desportivos",
      intro: "Se o seu clube precisa de um jogador, a diferença entre acertar e perder semanas está na forma como organiza a procura. Estes são os passos que os clubes usam para encontrar candidatos e decidir com mais informação.",
      sections: [
        { h2: "1. Defina o que precisa", items: [
          "Posição e perfil de jogo (por exemplo, um lateral que apoie o ataque ou um guarda-redes bom com os pés).",
          "Faixa etária, nível competitivo e disponibilidade para se juntar.",
          "Condições que oferece: tipo de contrato, alojamento, escalão e objetivos do clube.",
        ] },
        { h2: "2. Escolha onde procurar", items: [
          "A sua rede de contactos: treinadores, outros clubes e agentes de confiança.",
          "Plataformas onde os jogadores têm perfil com carreira e vídeo, para comparar sem escrever a cada um.",
          "Publicar uma procura para que os jogadores interessados se candidatem.",
        ] },
        { h2: "3. Avalie os candidatos", items: [
          "Veja a carreira e a regularidade: quantos anos, em que clubes e em que escalões.",
          "Peça vídeo de um jogo completo e não só de jogadas soltas.",
          "Peça referências a alguém que o conheça.",
          "Verifique os dados importantes (idade, documentação, situação contratual).",
        ] },
        { h2: "4. Organize e feche", p: "Guarde os candidatos em listas, compare-os e defina com tempo quem é a primeira opção e quem é a alternativa. Deixe por escrito o que foi acordado e reveja as regras da sua liga e federação antes de inscrever um jogador, sobretudo se for estrangeiro." },
      ],
      faq: [
        { q: "Como procuro jogadores se o meu clube tem pouco orçamento?", a: "Definir bem o perfil e usar plataformas com filtros poupa tempo. Publicar uma procura também permite que os jogadores interessados cheguem até si." },
        { q: "Posso procurar jogadores estrangeiros?", a: "Sim, mas antes reveja as regras da sua liga e federação sobre jogadores estrangeiros e a documentação necessária." },
        { q: "Como publico uma procura na FutboLink?", a: "Cria a conta de clube, agência ou recrutador e publica a procura com posição, nível e condições." },
      ],
      cta: "Crie a conta do seu clube e publique a sua procura.",
    },
  },
  "player-profile": {
    en: {
      slug: "how-to-build-a-footballer-profile",
      title: "How to build a footballer profile that gets you contacted | FutboLink",
      description: "What data, photos and video to put in your footballer profile so clubs and agents contact you: a step-by-step checklist.",
      h1: "How to build a footballer profile that gets a club to contact you",
      intro: "A club or an agent usually looks at your profile for just a few minutes. If they quickly find who you are, how you play and how to contact you, they are far more likely to write to you. Here is the list of what to include.",
      sections: [
        { h2: "Basic data", items: [
          "Full name, date of birth, nationality and, if you have one, a European passport.",
          "Height, weight, preferred foot and main and secondary position.",
          "The country where you live and the countries where you would be willing to play.",
        ] },
        { h2: "Photo and video", items: [
          "A clear front-facing photo, without filters and in good light.",
          "A short video (2 to 4 minutes) with your best plays, where you are identified from the start.",
          "If you can, a full match so the club can see your real performance.",
        ] },
        { h2: "Career", p: "List each club with the category and the years. A tidy, truthful career builds trust; clubs usually check." },
        { h2: "Contact and availability", items: [
          "A way of contacting you that you check every day.",
          "Say whether you are a free agent or under contract, and from when you can join.",
          "If you have an agent, say so and how to reach him.",
        ] },
        { h2: "Mistakes to avoid", items: [
          "Outdated or inflated data.",
          "Videos that do not identify the player or that show plays from years ago.",
          "A profile with no photo or with someone else's photo.",
        ] },
      ],
      faq: [
        { q: "How long should the video be?", a: "Between 2 and 4 minutes is usually enough, with the best at the start and the player clearly identified." },
        { q: "Can the profile be verified?", a: "Yes, on FutboLink you can verify your profile; the verified icon gives more trust to whoever is looking at it." },
        { q: "How often should I update it?", a: "At the end of each season and every time you change club or add a new video." },
      ],
      cta: "Create your profile and show clubs your career.",
    },
    pt: {
      slug: "como-criar-o-perfil-de-futebolista",
      title: "Como criar o perfil de futebolista para os clubes o contactarem | FutboLink",
      description: "Que dados, fotos e vídeo pôr no perfil de futebolista para que clubes e agentes o contactem: lista de verificação passo a passo.",
      h1: "Como criar o perfil de futebolista para que um clube o contacte",
      intro: "Um clube ou um agente costuma ver o seu perfil durante poucos minutos. Se encontrar rapidamente quem é, como joga e como contactá-lo, é muito mais provável que lhe escreva. Eis a lista do que convém incluir.",
      sections: [
        { h2: "Dados básicos", items: [
          "Nome completo, data de nascimento, nacionalidade e, se tiver, passaporte europeu.",
          "Altura, peso, pé preferencial e posição principal e secundária.",
          "O país onde vive e os países onde estaria disposto a jogar.",
        ] },
        { h2: "Foto e vídeo", items: [
          "Uma foto nítida de frente, sem filtros e com boa luz.",
          "Um vídeo curto (2 a 4 minutos) com as suas melhores jogadas, onde seja identificado desde o início.",
          "Se puder, um jogo completo para que o clube veja o seu rendimento real.",
        ] },
        { h2: "Carreira", p: "Liste cada clube com o escalão e os anos. Uma carreira organizada e verdadeira dá confiança; os clubes costumam verificar." },
        { h2: "Contacto e disponibilidade", items: [
          "Um meio de contacto que veja todos os dias.",
          "Indique se está livre ou com contrato e desde quando se pode juntar.",
          "Se tem agente, indique-o e como contactá-lo.",
        ] },
        { h2: "Erros a evitar", items: [
          "Dados desatualizados ou inflacionados.",
          "Vídeos sem identificar o jogador ou com jogadas de há anos.",
          "Perfil sem foto ou com a foto de outra pessoa.",
        ] },
      ],
      faq: [
        { q: "Que duração deve ter o vídeo?", a: "Entre 2 e 4 minutos costuma bastar, com o melhor no início e o jogador bem identificado." },
        { q: "Pode verificar-se o perfil?", a: "Sim, na FutboLink pode verificar o seu perfil; o ícone de verificado dá mais confiança a quem o vê." },
        { q: "Com que frequência convém atualizá-lo?", a: "No fim de cada época e sempre que mudar de clube ou juntar um vídeo novo." },
      ],
      cta: "Crie o seu perfil e mostre a sua carreira aos clubes.",
    },
  },
};
