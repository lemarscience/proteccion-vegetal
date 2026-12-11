const trabajos = [
  {
    "titulo": "Efecto de bioestimulantes en la germinación y en el crecimiento vegetativo del cultivo de algodón",
    "anio": 2026,
    "detalleAnio": "Año del ensayo",
    "cultivo": "Algodón",
    "producto": "Bioestimulantes",
    "url": "https://lemarscience.github.io/biocotton/?origen=proteccion-vegetal"
  },
  {
    "titulo": "Evaluación de los efectos de fitosanitarios no convencionales para el control y prevención de enfermedades en maíz",
    "id": "82ab8d09-9799-40dd-9777-8cb7489482b2",
    "cultivo": "Maíz",
    "enfermedad": "Enfermedades del maíz",
    "producto": "Fitosanitarios no convencionales",
    "anio": 2024
  },
  {
    "titulo": "Seguimiento y monitoreo de Spodoptera frugiperda en lotes de maíz en el oeste chaqueño",
    "id": "b687dfc7-caff-44c2-8622-6107aaced26b",
    "cultivo": "Maíz",
    "plaga": "Oruga cogollera",
    "anio": 2020
  },
  {
    "titulo": "Determinación de la susceptibilidad de distintas poblaciones de Aphis gossypii (Glover.) al insecticida neonicotenoide acetamiprid",
    "id": "91d3f8aa-05bf-4198-9779-d1c4c66092e8",
    "cultivo": "Algodón",
    "plaga": "Pulgones",
    "producto": "Insecticidas",
    "anio": 2021
  },
  {
    "titulo": "Relevamiento de hospedantes espontáneos de Pyricularia spp. en Corrientes",
    "id": "1ef03fb0-f487-4393-97d3-572111c26470",
    "agente": "Hongos",
    "enfermedad": "Piriculariosis",
    "anio": 2017
  },
  {
    "titulo": "Efectos de la vegetación natural a escala local y de paisaje sobre la abundancia y el daño por chinches (Hemíptera; Pentatomidae) en cultivos de arroz",
    "id": "ce21dc63-5040-4af4-b596-d08b9fe41941",
    "cultivo": "Arroz",
    "plaga": "Chinches",
    "anio": 2018
  }
];
const filtros = document.querySelector('#filtros');
const buscar = document.querySelector('#buscar');
const cantidad = document.querySelector('#cantidad');
const lista = document.querySelector('#trabajos');
const categorias = Array.from(filtros.querySelectorAll('select'));

function normalizar(texto) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

function crearResultado(trabajo) {
  const ficha = document.createElement('li');
  const titulo = document.createElement('h3');
  const anio = document.createElement('time');
  anio.className = 'anio-trabajo';
  anio.dateTime = String(trabajo.anio);
  anio.textContent = trabajo.detalleAnio
    ? trabajo.anio + ' · ' + trabajo.detalleAnio
    : String(trabajo.anio);

  const enlace = document.createElement('a');
  enlace.href = trabajo.url ?? ('https://repositorio.unne.edu.ar/items/' + trabajo.id);
  enlace.textContent = trabajo.titulo;
  titulo.append(enlace);

  const temas = document.createElement('div');
  temas.className = 'temas';
  for (const categoria of categorias) {
    const tema = trabajo[categoria.name];
    if (!tema) continue;
    const etiqueta = document.createElement('span');
    etiqueta.textContent = tema;
    temas.append(etiqueta);
  }

  ficha.append(anio, titulo, temas);
  return ficha;
}

function mostrarTrabajos() {
  const palabras = normalizar(buscar.value).split(/\s+/).filter(Boolean);
  const resultados = trabajos.filter(trabajo => {
    const temas = categorias.map(categoria => trabajo[categoria.name]);
    const texto = normalizar([trabajo.titulo, trabajo.anio, ...temas].join(' '));
    return palabras.every(palabra => texto.includes(palabra)) &&
      categorias.every(categoria => !categoria.value || trabajo[categoria.name] === categoria.value);
  }).sort((a, b) => b.anio - a.anio);
  lista.replaceChildren(...resultados.map(crearResultado));
  cantidad.textContent = resultados.length === 0
    ? 'No se encontraron trabajos con esta búsqueda.'
    : resultados.length === 1 ? '1 trabajo encontrado' : resultados.length + ' trabajos encontrados';
}

filtros.addEventListener('input', mostrarTrabajos);
buscar.addEventListener('input', mostrarTrabajos);
filtros.addEventListener('reset', () => setTimeout(mostrarTrabajos, 0));
filtros.addEventListener('submit', evento => evento.preventDefault());
mostrarTrabajos();
