'use strict';
const projects = {
  hospital: {
    title: 'Hospital Simulator', category: 'Simulação hospitalar', status: 'Protótipo demonstrativo',
    image: '/assets/img/projects/hospital-plan.png', alt: 'Planta isométrica do Hospital Planner com uma cama selecionada',
    intro: 'O que acontece à fila de triagem quando chegam mais pessoas à urgência?',
    context: 'Um simulador para explorar cenários de organização e resposta hospitalar a partir de uma planta. Foi desenvolvido para experimentar e discutir hipóteses, não para orientar decisões clínicas.',
    features: 'Altere os recursos disponíveis e compare as filas e os tempos de espera em diferentes cenários. O gráfico ilustra o efeito de aumentar as chegadas sem reforçar a equipa.',
    link: null
  },
  webpls: {
    title: 'WebPLS Gaia', category: 'Planeamento em saúde', status: 'Página pública · Eixos estratégicos',
    image: '/assets/img/projects/webpls-axes.jpg', alt: 'Os sete eixos estratégicos do Plano Local de Saúde',
    intro: 'Um portal para consultar o Plano Local de Saúde de Gaia e Espinho.',
    context: 'O microsite do Plano Local de Saúde da ULS Gaia e Espinho organiza a informação do plano em páginas de diagnóstico, prioridades, eixos, programas e monitorização.',
    features: 'A página apresentada cruza os eixos estratégicos com propostas de intervenção, grupos temáticos e indicadores. A navegação permite acompanhar a ligação entre estratégia e respostas locais.',
    link: 'https://webplsulsge.vercel.app/objetivos-eixos.html'
  },
  pmtool: {
    title: 'PMTool', category: 'Process Mining', status: 'Análise de processos · Em desenvolvimento',
    image: '/assets/img/projects/pm-overview.png', alt: 'Visão geral do PMTool com dados sintéticos de rastreio',
    intro: 'Dos registos de atividade aos percursos reais de um processo.',
    context: 'O PMTool permite analisar registos de eventos para descobrir percursos, comparar modelos e estudar o desempenho de processos. Os programas de rastreio são uma das suas aplicações; a abordagem também se aplica a outros serviços e circuitos administrativos.',
    features: 'Identificar variantes, analisar tempos de espera e pontos de acumulação, comparar o percurso observado com um modelo de referência e explorar desvios. A imagem mostra um exemplo de rastreio com dados sintéticos.',
    link: '/pt/process-mining-saude.html', label: 'Explorar o percurso de rastreio'
  },
  mapping: {
    title: 'Rede de saúde de Gaia e Espinho', category: 'Dados e inteligência territorial', status: 'Mapping & GIS · Censos 2021',
    image: '/assets/img/projects/health-network-3d.jpg', alt: 'Polos de cuidados primários e urgência hospitalar no território de Gaia, Espinho e Lomba',
    intro: 'Análise territorial da rede de cuidados de saúde.',
    context: 'O mapa combina o relevo de Gaia, Espinho e Lomba com dados dos Censos 2021 e da rede rodoviária.',
    features: 'O mapa identifica 15 polos de cuidados primários e a urgência do Hospital Eduardo Santos Silva. Os percursos são estimativas do modelo rodoviário.',
    link: '/pt/mapa-populacao.html', label: 'Consultar o mapa'
  }
};
const projectsEn = {
  hospital: {
    title:'Hospital Simulator', category:'Hospital simulation', status:'Demonstration prototype',
    image:'/assets/img/projects/hospital-plan.png', alt: 'Hospital Planner isometric layout with a bed selected',
    intro:'What happens to the triage queue when more people arrive at the emergency department?',
    context:'A simulator for exploring hospital organisation and response scenarios using a floor plan. It was developed to test and discuss ideas, not to guide clinical decisions.',
    features:'Adjust resources and compare queues and waiting times across scenarios. The chart illustrates what happens when arrivals increase but staffing stays the same.', link:null
  },
  webpls: {
    title:'WebPLS Gaia', category:'Health planning', status:'Public portal · Strategic priorities',
    image:'/assets/img/projects/webpls-axes.jpg', alt: 'The seven strategic priorities of the Local Health Plan',
    intro:'A portal for exploring the Gaia e Espinho Local Health Plan.',
    context:'The Local Health Plan microsite brings together the health assessment, priorities, strategic areas, programmes and monitoring for ULS Gaia e Espinho.',
    features:'Explore how strategic priorities connect with proposed interventions, working groups and indicators, and follow the link between planning and local action.',
    link:'https://webplsulsge.vercel.app/objetivos-eixos.html'
  },
  mapping: {
    title:'Gaia and Espinho healthcare network', category:'Data and geographic analysis', status:'Mapping & GIS · 2021 census',
    image:'/assets/img/projects/health-network-3d.jpg', alt: 'Primary care sites and emergency department in Gaia, Espinho and Lomba',
    intro:'Spatial analysis of the healthcare network.',
    context:'The map combines the terrain of Gaia, Espinho and Lomba with 2021 census data and the road network.',
    features:'The map identifies 15 primary care sites and the emergency department at Hospital Eduardo Santos Silva. Routes are based on a road network model.',
    link:'/en/population-map.html', label:'View the map'
  },
  pmtool: {
    title:'PMTool', category:'Process mining', status:'Process analysis · In development',
    image:'/assets/img/projects/pm-overview.png', alt: 'PMTool overview using synthetic screening data',
    intro:'Turn activity records into an understanding of how a process actually works.',
    context:'PMTool analyses event logs to discover pathways, compare models and study process performance. Screening programmes are one application; the approach also applies to other services and administrative workflows.',
    features:'Identify variants, examine waiting times and bottlenecks, compare observed pathways with a reference model and investigate deviations. The image shows a screening example using synthetic data.', link:'/en/process-mining-healthcare.html', label:'Explore the screening pathway'
  }
};
const dialog = document.getElementById('project-dialog');
const queueDemo = document.getElementById('queue-demo');
const pt = document.documentElement.lang.startsWith('pt');
// Illustrative queue balance, not a simulator export. Both panels use the same scale.
for (const arrivals of [7, 9]) {
    const panel = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = arrivals + (pt ? ' chegadas / 15 min' : ' arrivals / 15 min');
    panel.append(title);
    for (let interval = 1; interval <= 4; interval++) {
        const waiting = (arrivals - 6) * interval;
        const row = document.createElement('div');
        row.className = 'queue-row';
        const bar = document.createElement('span');
        bar.style.width = (100 * waiting / 12) + '%';
        row.append(interval * 15 + ' min', bar, String(waiting));
        panel.append(row);
    }
    queueDemo.querySelector('.queue-grid').append(panel);
}
const link = document.getElementById('detail-link');
const originalLabel = link.firstChild.textContent;
let previousFocus;
document.querySelectorAll('[data-project]').forEach(button => {
  button.addEventListener('click', () => {
    const project = (document.documentElement.lang === 'en' ? projectsEn : projects)[button.dataset.project];
    previousFocus = button;
    for (const key of ['title','category','status','intro','context','features']) {
      document.getElementById('detail-' + key).textContent = project[key];
    }
    const image = document.getElementById('detail-image');
    image.src = project.image;
    image.alt = project.alt;
    queueDemo.hidden = button.dataset.project !== 'hospital';
    link.firstChild.textContent = project.label || originalLabel;
    link.target = project.label ? '_self' : '_blank';
    if (!project.link) link.removeAttribute('href');
    link.hidden = !project.link;
    if (project.link) link.href = project.link;
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.classList.add('modal-open');
    document.getElementById('close').focus();
  });
});
document.getElementById('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  const rect = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
});
dialog.addEventListener('close', () => {
  document.body.classList.remove('modal-open');
  if (previousFocus) previousFocus.focus();
});
