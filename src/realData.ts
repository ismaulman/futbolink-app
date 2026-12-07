// Datos reales de futbolink.net (casos de éxito y fichajes publicados), tomados de la API.
// Cuando la app se conecte a la API llegan solos; mientras, quedan fijos acá.
const R2 = "https://pub-a77ca935b7d648d68ee649162076971b.r2.dev/images/";

// Escudos reales de los clubes que aparecen en la plataforma.
export const CLUB_LOGOS: Record<string, string> = {
  "Cotronei 1994": `${R2}c3888812-c268-4017-949b-082a136e653f.png`,
  Pietramontecorvino: `${R2}f7623335-3e75-49ca-8fcd-4bd835083bf2.png`,
  "Concórdia AC": `${R2}b1011de0-3fcf-4506-9410-5b430dd729fe.png`,
  "Ljungskile SK": `${R2}fd7f3732-8fe0-46ed-8f05-01eb72a40274.png`,
  "Deportivo Murcia FC": `${R2}000f5397-c11f-48c1-ab50-f7f3f8548035.png`,
  Pizzo: `${R2}bdd675c3-3d7c-4dc9-b23a-aefefd0df420.png`,
  "Marbella Fútbol Club": `${R2}80b8e323-deb5-488f-9a34-714b6f38dd22.png`,
  "Guardiagrele 2016": `${R2}4c6a7108-3f26-4e4d-9bb2-1ca5fb6e599d.png`,
  "AS Académie Lanoria": `${R2}9869def1-9280-4d1d-8f6b-c0fa980c30ce.png`,
  "Academia de Real Internacional": `${R2}c25949ba-8004-4b07-a04d-bb405e7c1a60.png`,
  "CSyD Presidente Derqui": `${R2}bb2aa138-0afd-42b4-9b26-3b5845ec03bf.png`,
  Caprioli: `${R2}72283247-e9f1-40e2-9452-59834783c012.png`,
  "SV Juliana '31": `${R2}4f5951b0-7cce-449a-b7b8-f14f575622a4.png`,
  "Sportfreunde Lotte": `${R2}455cd07c-a1fd-4e70-a709-1bb66a1fb76b.png`,
  "CP El Ejido": `${R2}0cc96e05-1231-4b2f-9479-3e81af3bbd6f.png`,
};

export const logoOf = (club?: string | null) => (club ? CLUB_LOGOS[club] : undefined);

export const R2_IMAGES = R2;
