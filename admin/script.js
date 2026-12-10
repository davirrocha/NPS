/* ==========================================
   CONFIGURAÇÕES
========================================== */

// Endereço do nosso backend
const ambienteLocal = ['localhost', '127.0.0.1']
    .includes(window.location.hostname);

const API_URL = ambienteLocal
    ? 'http://localhost:3000/api/respostas'
    : 'https://api-nps.h4solution.com.br/api/respostas';

const token = sessionStorage.getItem('token');

function encerrarSessao() {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('usuario');

    window.location.replace('login.html');
}

if (!token) {
    encerrarSessao();
}

// Armazenamento das avaliações
let todasAvaliacoes = [];

// Instâncias dos gráficos
let graficoNotas = null;
let graficoCategorias = null;


/* ==========================================
   ELEMENTOS HTML
========================================== */

const elementos = {
    nps: document.getElementById('npsGeral'),
    total: document.getElementById('totalAvaliacoes'),

    promotores: document.getElementById('totalPromotores'),
    neutros: document.getElementById('totalNeutros'),
    detratores: document.getElementById('totalDetratores'),

    percentualPromotores: document.getElementById('percentualPromotores'),
    percentualNeutros: document.getElementById('percentualNeutros'),
    percentualDetratores: document.getElementById('percentualDetratores'),

    empresa: document.getElementById('empresaFiltro'),
    dataInicio: document.getElementById('dataInicio'),
    dataFim: document.getElementById('dataFim'),

    tabela: document.getElementById('tabelaAvaliacoes'),
    limparFiltros: document.getElementById('limparFiltros')
};


/* ==========================================
   BUSCAR DADOS DA API
========================================== */

async function carregarDados() {

    try {

        if (!token) return;

        const headers = {
            'Authorization': `Bearer ${token}`
        };

        const [respostasResponse, resumoResponse] =
            await Promise.all([
                fetch(API_URL, { headers }),
                fetch(`${API_URL}/resumo`, { headers })
            ]);

        if (
            respostasResponse.status === 401 ||
            respostasResponse.status === 403 ||
            resumoResponse.status === 401 ||
            resumoResponse.status === 403
        ) {
            encerrarSessao();
            return;
        }

        if (!respostasResponse.ok || !resumoResponse.ok) {
            throw new Error('Erro ao consultar a API.');
        }

        const respostas = await respostasResponse.json();
        const resumo = await resumoResponse.json();

        if (!Array.isArray(respostas)) {
            throw new Error('Formato de avaliações inválido.');
        }

        todasAvaliacoes = respostas;

        preencherFiltroEmpresas();

        // Exibir indicadores e avaliações
        aplicarFiltros();

    } catch (erro) {

        console.error('Erro ao carregar dados:', erro);

        elementos.tabela.innerHTML = `
            <tr>
                <td colspan="6">
                    Não foi possível carregar as avaliações.
                    Verifique se o backend está funcionando.
                </td>
            </tr>
        `;

    }

}


/* ==========================================
   FORMATAR DATA
========================================== */

function formatarData(data) {

    if (!data) return '-';

    const dataString = String(data);

    // Evita problemas de fuso horário
    const partes = dataString.substring(0, 10).split('-');

    if (partes.length !== 3) return dataString;

    const [ano, mes, dia] = partes;

    if (!ano || !mes || !dia) return dataString;

    return `${dia}/${mes}/${ano}`;
}


/* ==========================================
   CLASSIFICAR CLIENTES
========================================== */

function classificarNota(nota) {

    nota = Number(nota);

    if (nota >= 9) return 'Promotor';

    if (nota >= 7) return 'Neutro';

    return 'Detrator';

}


/* ==========================================
   PREENCHER FILTRO DE EMPRESAS
========================================== */

function preencherFiltroEmpresas() {

    const empresas = [
        ...new Set(
            todasAvaliacoes
                .map(item => item.empresa)
                .filter(Boolean)
        )
    ].sort();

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

}


/* ==========================================
   APLICAR FILTROS
========================================== */

function aplicarFiltros() {

    const empresaSelecionada = elementos.empresa.value;

    const dataInicio = elementos.dataInicio.value;
    const dataFim = elementos.dataFim.value;

    const avaliacoesFiltradas = todasAvaliacoes.filter(item => {

        const data = String(item.data_resposta || '').substring(0, 10);

        const correspondeEmpresa =
            !empresaSelecionada ||
            item.empresa === empresaSelecionada;

        const correspondeDataInicio =
            !dataInicio || data >= dataInicio;

        const correspondeDataFim =
            !dataFim || data <= dataFim;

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
   ATUALIZAR INDICADORES
========================================== */

function atualizarIndicadores(avaliacoes) {

    const total = avaliacoes.length;

    let promotores = 0;
    let neutros = 0;
    let detratores = 0;

    avaliacoes.forEach(item => {

        const categoria = classificarNota(item.nota);

        if (categoria === 'Promotor') promotores++;

        if (categoria === 'Neutro') neutros++;

        if (categoria === 'Detrator') detratores++;

    });

    const percentual = quantidade => {

        return total
            ? ((quantidade / total) * 100).toFixed(1)
            : '0.0';

    };

    const percentualPromotores = percentual(promotores);
    const percentualNeutros = percentual(neutros);
    const percentualDetratores = percentual(detratores);

    const nps = total
        ? Math.round(
            (promotores / total * 100) -
            (detratores / total * 100)
        )
        : 0;

    elementos.nps.textContent = total ? nps : '--';

    elementos.total.textContent = total;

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

        const nota = Number(item.nota);

        if (Number.isInteger(nota) && nota >= 0 && nota <= 10) {
            distribuicao[nota]++;
        }

    });

    const contexto = document
        .getElementById('graficoNotas')
        .getContext('2d');

    if (graficoNotas) {
        graficoNotas.destroy();
    }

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

    let promotores = 0;
    let neutros = 0;
    let detratores = 0;

    avaliacoes.forEach(item => {

        const categoria = classificarNota(item.nota);

        if (categoria === 'Promotor') promotores++;

        if (categoria === 'Neutro') neutros++;

        if (categoria === 'Detrator') detratores++;

    });

    const contexto = document
        .getElementById('graficoCategorias')
        .getContext('2d');

    if (graficoCategorias) {
        graficoCategorias.destroy();
    }

    graficoCategorias = new Chart(contexto, {

        type: 'doughnut',

        data: {

            labels: [
                'Promotores',
                'Neutros',
                'Detratores'
            ],

            datasets: [{

                data: [
                    promotores,
                    neutros,
                    detratores
                ],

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

        const linha = document.createElement('tr');
        const coluna = document.createElement('td');

        coluna.colSpan = 10;
        coluna.textContent = 'Nenhuma avaliação encontrada.';

        linha.appendChild(coluna);
        elementos.tabela.appendChild(linha);

        return;

    }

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
                valor === null || valor === undefined || valor === ''
                    ? '-'
                    : String(valor);

            linha.appendChild(coluna);

        });

        elementos.tabela.appendChild(linha);

    });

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


elementos.limparFiltros.addEventListener('click', () => {

    elementos.empresa.value = '';

    elementos.dataInicio.value = '';

    elementos.dataFim.value = '';

    aplicarFiltros();

});


/* ==========================================
   INICIALIZAR PAINEL
========================================== */

if (token) {

    try {
        const usuario = JSON.parse(
            sessionStorage.getItem('usuario') || '{}'
        );

        document.getElementById('nomeUsuario').textContent =
            usuario?.nome || 'Administrador';

    } catch {
        document.getElementById('nomeUsuario').textContent =
            'Administrador';
    }

    document.getElementById('btnLogout')
        .addEventListener('click', encerrarSessao);

    carregarDados();

    // Atualização automática a cada 15 segundos
    setInterval(carregarDados, 15000);
}