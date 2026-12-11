
/* ==========================================
   CONFIGURAÇÕES
========================================== */

const ambienteLocal = ['localhost', '127.0.0.1']
    .includes(window.location.hostname);

const API_URL = ambienteLocal
    ? 'http://localhost:3000/api/respostas'
    : 'https://api-nps.h4solution.com.br/api/respostas';

const INTERVALO_ATUALIZACAO = 15000;
const TIMEOUT_REQUISICAO = 10000;

const token = sessionStorage.getItem('token');

let todasAvaliacoes = [];

let graficoNotas = null;
let graficoCategorias = null;

let carregandoDados = false;
let sessaoEncerrada = false;
let intervaloAtualizacao = null;
let controladorRequisicao = null;


/* ==========================================
   ENCERRAR SESSÃO
========================================== */

function encerrarSessao() {

    if (sessaoEncerrada) return;

    sessaoEncerrada = true;

    if (intervaloAtualizacao !== null) {
        clearInterval(intervaloAtualizacao);
        intervaloAtualizacao = null;
    }

    if (controladorRequisicao) {
        controladorRequisicao.abort();
    }

    sessionStorage.removeItem('token');
    sessionStorage.removeItem('usuario');

    window.location.replace('login.html');

}

if (!token) {
    encerrarSessao();
}


/* ==========================================
   ELEMENTOS HTML
========================================== */

const elementos = {

    nps: document.getElementById('npsGeral'),
    total: document.getElementById('totalAvaliacoes'),

    promotores: document.getElementById('totalPromotores'),
    neutros: document.getElementById('totalNeutros'),
    detratores: document.getElementById('totalDetratores'),

    percentualPromotores:
        document.getElementById('percentualPromotores'),

    percentualNeutros:
        document.getElementById('percentualNeutros'),

    percentualDetratores:
        document.getElementById('percentualDetratores'),

    empresa: document.getElementById('empresaFiltro'),
    dataInicio: document.getElementById('dataInicio'),
    dataFim: document.getElementById('dataFim'),

    tabela: document.getElementById('tabelaAvaliacoes'),
    limparFiltros: document.getElementById('limparFiltros')

};


/* ==========================================
   EXIBIR MENSAGEM NA TABELA
========================================== */

function exibirMensagemTabela(mensagem) {

    elementos.tabela.replaceChildren();

    const linha = document.createElement('tr');
    const coluna = document.createElement('td');

    coluna.colSpan = 10;
    coluna.textContent = mensagem;

    linha.appendChild(coluna);

    elementos.tabela.appendChild(linha);

}


/* ==========================================
   BUSCAR DADOS DA API
========================================== */

async function carregarDados() {

    if (
        !token ||
        sessaoEncerrada ||
        carregandoDados ||
        document.hidden
    ) {
        return;
    }

    carregandoDados = true;

    controladorRequisicao = new AbortController();

    const timeout = setTimeout(() => {

        controladorRequisicao?.abort();

    }, TIMEOUT_REQUISICAO);

    try {

        const resposta = await fetch(API_URL, {

            method: 'GET',

            headers: {
                Authorization: `Bearer ${token}`
            },

            cache: 'no-store',

            signal: controladorRequisicao.signal

        });

        if (
            resposta.status === 401 ||
            resposta.status === 403
        ) {
            encerrarSessao();
            return;
        }

        if (resposta.status === 429) {

            throw new Error(
                'Limite de requisições atingido.'
            );

        }

        if (!resposta.ok) {

            throw new Error(
                'Erro ao consultar a API.'
            );

        }

        const respostas = await resposta.json();

        if (!Array.isArray(respostas)) {

            throw new Error(
                'Formato de avaliações inválido.'
            );

        }

        if (sessaoEncerrada) return;

        todasAvaliacoes = respostas;

        preencherFiltroEmpresas();

        aplicarFiltros();

    } catch (erro) {

        if (sessaoEncerrada) return;

        console.error(
            'Erro ao carregar dados:',
            erro.message
        );

        exibirMensagemTabela(
            'Não foi possível atualizar as avaliações. ' +
            'Aguarde a próxima atualização.'
        );

    } finally {

        clearTimeout(timeout);

        controladorRequisicao = null;

        carregandoDados = false;

    }

}


/* ==========================================
   FORMATAR DATA
========================================== */

function formatarData(data) {

    if (!data) return '-';

    const dataString = String(data);

    const partes = dataString
        .substring(0, 10)
        .split('-');

    if (partes.length !== 3) {
        return dataString;
    }

    const [ano, mes, dia] = partes;

    if (!ano || !mes || !dia) {
        return dataString;
    }

    return `${dia}/${mes}/${ano}`;

}


/* ==========================================
   CLASSIFICAR CLIENTES
========================================== */

function classificarNota(nota) {

    if (
        nota === null ||
        nota === undefined ||
        nota === ''
    ) {
        return null;
    }

    nota = Number(nota);

    if (
        !Number.isInteger(nota) ||
        nota < 0 ||
        nota > 10
    ) {
        return null;
    }

    if (nota >= 9) return 'Promotor';

    if (nota >= 7) return 'Neutro';

    return 'Detrator';

}


/* ==========================================
   PREENCHER FILTRO DE EMPRESAS
========================================== */

function preencherFiltroEmpresas() {

    const empresaSelecionada =
        elementos.empresa.value;

    const empresas = [

        ...new Set(

            todasAvaliacoes
                .map(item => item.empresa)
                .filter(empresa =>
                    typeof empresa === 'string' &&
                    empresa.trim()
                )

        )

    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));

    elementos.empresa.replaceChildren();

    const opcaoTodas = document.createElement('option');

    opcaoTodas.value = '';

    opcaoTodas.textContent = 'Todas as empresas';

    elementos.empresa.appendChild(opcaoTodas);

    empresas.forEach(empresa => {

        const opcao = document.createElement('option');

        opcao.value = empresa;

        opcao.textContent = empresa;

        elementos.empresa.appendChild(opcao);

    });

    // Preservar a empresa selecionada

    if (empresas.includes(empresaSelecionada)) {

        elementos.empresa.value = empresaSelecionada;

    } else {

        elementos.empresa.value = '';

    }

}


/* ==========================================
   APLICAR FILTROS
========================================== */

function aplicarFiltros() {

    if (sessaoEncerrada) return;

    const empresaSelecionada =
        elementos.empresa.value;

    const dataInicio = elementos.dataInicio.value;

    const dataFim = elementos.dataFim.value;

    const avaliacoesFiltradas =
        todasAvaliacoes.filter(item => {

            const data = String(
                item.data_resposta || ''
            ).substring(0, 10);

            const correspondeEmpresa =
                !empresaSelecionada ||
                item.empresa === empresaSelecionada;

            const correspondeDataInicio =
                !dataInicio ||
                data >= dataInicio;

            const correspondeDataFim =
                !dataFim ||
                data <= dataFim;

            return (

                correspondeEmpresa &&
                correspondeDataInicio &&
                correspondeDataFim

            );

        });

    atualizarIndicadores(avaliacoesFiltradas);

    atualizarGraficos(avaliacoesFiltradas);

    atualizarTabela(avaliacoesFiltradas);

}


/* ==========================================
   CALCULAR CATEGORIAS
========================================== */

function calcularCategorias(avaliacoes) {

    let promotores = 0;
    let neutros = 0;
    let detratores = 0;

    avaliacoes.forEach(item => {

        const categoria = classificarNota(item.nota);

        if (categoria === 'Promotor') promotores++;

        if (categoria === 'Neutro') neutros++;

        if (categoria === 'Detrator') detratores++;

    });

    return {

        promotores,
        neutros,
        detratores,

        totalValidas:
            promotores + neutros + detratores

    };

}


/* ==========================================
   ATUALIZAR INDICADORES
========================================== */

function atualizarIndicadores(avaliacoes) {

    const {

        promotores,
        neutros,
        detratores,
        totalValidas

    } = calcularCategorias(avaliacoes);

    const percentual = quantidade => {

        return totalValidas

            ? (
                (quantidade / totalValidas) * 100
            ).toFixed(1)

            : '0.0';

    };

    const percentualPromotores =
        percentual(promotores);

    const percentualNeutros =
        percentual(neutros);

    const percentualDetratores =
        percentual(detratores);

    const nps = totalValidas

        ? Math.round(

            (promotores / totalValidas * 100) -
            (detratores / totalValidas * 100)

        )

        : 0;

    elementos.nps.textContent =
        totalValidas ? nps : '--';

    elementos.total.textContent =
        avaliacoes.length;

    elementos.promotores.textContent = promotores;

    elementos.neutros.textContent = neutros;

    elementos.detratores.textContent = detratores;

    elementos.percentualPromotores.textContent =
        `${percentualPromotores}%`;

    elementos.percentualNeutros.textContent =
        `${percentualNeutros}%`;

    elementos.percentualDetratores.textContent =
        `${percentualDetratores}%`;

}


/* ==========================================
   ATUALIZAR GRÁFICO DE NOTAS
========================================== */

function atualizarGraficoNotas(avaliacoes) {

    const distribuicao = Array(11).fill(0);

    avaliacoes.forEach(item => {

        if (!classificarNota(item.nota)) return;

        const nota = Number(item.nota);

        distribuicao[nota]++;

    });

    // Atualizar gráfico existente

    if (graficoNotas) {

        graficoNotas.data.datasets[0].data =
            distribuicao;

        graficoNotas.update('none');

        return;

    }

    const contexto = document

        .getElementById('graficoNotas')

        .getContext('2d');

    graficoNotas = new Chart(contexto, {

        type: 'bar',

        data: {

            labels: [

                '0', '1', '2', '3', '4',
                '5', '6', '7', '8', '9', '10'

            ],

            datasets: [{

                label: 'Quantidade de avaliações',

                data: distribuicao,

                backgroundColor: '#3B82F6',

                borderRadius: 6,

                maxBarThickness: 35

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    display: false
                }

            },

            scales: {

                x: {

                    ticks: {
                        color: '#94a3b8'
                    },

                    grid: {
                        display: false
                    }

                },

                y: {

                    beginAtZero: true,

                    ticks: {

                        color: '#94a3b8',

                        precision: 0

                    },

                    grid: {
                        color: '#2d333d'
                    }

                }

            }

        }

    });

}


/* ==========================================
   ATUALIZAR GRÁFICO DE CATEGORIAS
========================================== */

function atualizarGraficoCategorias(avaliacoes) {

    const {

        promotores,
        neutros,
        detratores

    } = calcularCategorias(avaliacoes);

    const dados = [

        promotores,
        neutros,
        detratores

    ];

    // Atualizar gráfico existente

    if (graficoCategorias) {

        graficoCategorias.data.datasets[0].data =
            dados;

        graficoCategorias.update('none');

        return;

    }

    const contexto = document

        .getElementById('graficoCategorias')

        .getContext('2d');

    graficoCategorias = new Chart(contexto, {

        type: 'doughnut',

        data: {

            labels: [

                'Promotores',
                'Neutros',
                'Detratores'

            ],

            datasets: [{

                data: dados,

                backgroundColor: [

                    '#22C55E',
                    '#EAB308',
                    '#EF4444'

                ],

                borderWidth: 0

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {

                    position: 'bottom',

                    labels: {

                        color: '#f1f5f9',

                        padding: 18

                    }

                }

            }

        }

    });

}


/* ==========================================
   ATUALIZAR OS GRÁFICOS
========================================== */

function atualizarGraficos(avaliacoes) {

    atualizarGraficoNotas(avaliacoes);

    atualizarGraficoCategorias(avaliacoes);

}


/* ==========================================
   ATUALIZAR TABELA
========================================== */

function atualizarTabela(avaliacoes) {

    elementos.tabela.replaceChildren();

    if (avaliacoes.length === 0) {

        exibirMensagemTabela(
            'Nenhuma avaliação encontrada.'
        );

        return;

    }

    const fragmento = document.createDocumentFragment();

    avaliacoes.forEach(item => {

        const linha = document.createElement('tr');

        const valores = [

            item.nome,
            item.email,
            item.empresa,
            item.nota,
            item.motivo,
            item.atendimento_consultor,
            item.comprometimento_consultor,
            item.sugestao_melhoria,
            item.comentario,
            formatarData(item.data_resposta)

        ];

        valores.forEach(valor => {

            const coluna = document.createElement('td');

            coluna.textContent =

                valor === null ||
                    valor === undefined ||
                    valor === ''

                    ? '-'

                    : String(valor);

            linha.appendChild(coluna);

        });

        fragmento.appendChild(linha);

    });

    elementos.tabela.appendChild(fragmento);

}


/* ==========================================
   EVENTOS DOS FILTROS
========================================== */

elementos.empresa.addEventListener(

    'change',

    aplicarFiltros

);

elementos.dataInicio.addEventListener(

    'change',

    aplicarFiltros

);

elementos.dataFim.addEventListener(

    'change',

    aplicarFiltros

);

elementos.limparFiltros.addEventListener(

    'click',

    () => {

        elementos.empresa.value = '';

        elementos.dataInicio.value = '';

        elementos.dataFim.value = '';

        aplicarFiltros();

    }

);


/* ==========================================
   CONTROLE DE VISIBILIDADE DA PÁGINA
========================================== */

document.addEventListener(

    'visibilitychange',

    () => {

        if (
            !document.hidden &&
            !sessaoEncerrada &&
            token
        ) {

            carregarDados();

        }

    }

);


/* ==========================================
   INICIALIZAR PAINEL
========================================== */

if (token && !sessaoEncerrada) {

    try {

        const usuario = JSON.parse(

            sessionStorage.getItem('usuario') || '{}'

        );

        document.getElementById('nomeUsuario')
            .textContent =

            usuario?.nome || 'Administrador';

    } catch {

        document.getElementById('nomeUsuario')
            .textContent = 'Administrador';

    }

    document.getElementById('btnLogout')

        .addEventListener('click', encerrarSessao);

    carregarDados();

    intervaloAtualizacao = setInterval(

        carregarDados,

        INTERVALO_ATUALIZACAO

    );

}
