
let selectedScore = null;

const rating = document.getElementById("rating");
const form = document.getElementById("npsForm");
const header = document.getElementById("header");
const success = document.getElementById("success");
const btnStart = document.getElementById("btnStart");
const startButton = document.getElementById("startButton");
const submitButton = document.getElementById("submit");

// CAMPOS DAS NOVAS PERGUNTAS
const atendimentoConsultor = document.getElementById("atendimento_consultor");
const comprometimentoConsultor = document.getElementById("comprometimento_consultor");
const sugestaoMelhoria = document.getElementById("sugestaoMelhoria");
const sugestaoInput = document.getElementById("sugestao_melhoria");

// ENDEREÇO DA API
const ambienteLocal = ['localhost', '127.0.0.1']
    .includes(window.location.hostname);

const API_URL = ambienteLocal
    ? 'http://localhost:3000/api/respostas'
    : 'https://api-nps.h4solution.com.br/api/respostas';

// CAMPO CONDICIONAL DE SUGESTÃO

comprometimentoConsultor.addEventListener("change", function () {

    if (this.value === "Precisa Melhorar") {

        sugestaoMelhoria.style.display = "block";
        sugestaoInput.required = true;

    } else {

        sugestaoMelhoria.style.display = "none";
        sugestaoInput.required = false;
        sugestaoInput.value = "";

    }

});

// GERA AS NOTAS DE 0 A 10

for (let i = 0; i <= 10; i++) {

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = i;

    button.addEventListener("click", () => {

        selectedScore = i;

        document.querySelectorAll(".rating button")
            .forEach(btn => btn.classList.remove("active"));

        button.classList.add("active");

    });

    rating.appendChild(button);
}

// ENVIO DO FORMULÁRIO

form.addEventListener("submit", async function (event) {

    event.preventDefault();

    // CAPTURA DOS DADOS DO CLIENTE

    const nome = document.getElementById("nome").value.trim();
    const email = document.getElementById("email").value.trim();
    const empresa = document.getElementById("empresa").value.trim();
    const reason = document.getElementById("reason").value;
    const comment = document.getElementById("comment").value.trim();

    // CAPTURA DAS NOVAS AVALIAÇÕES

    const atendimento = atendimentoConsultor.value;
    const comprometimento = comprometimentoConsultor.value;
    const sugestao = sugestaoInput.value.trim();

    // VERIFICA SE UMA NOTA FOI SELECIONADA

    if (selectedScore === null) {
        alert("Selecione uma nota de 0 a 10.");
        return;
    }

    // VERIFICA O MOTIVO DA AVALIAÇÃO

    if (!reason) {
        alert("Selecione o motivo da sua avaliação.");
        return;
    }

    // CLASSIFICAÇÃO NPS

    let classification;

    if (selectedScore <= 6) {
        classification = "Detrator";

    } else if (selectedScore <= 8) {
        classification = "Neutro";

    } else {
        classification = "Promotor";
    }

    // MONTA OS DADOS PARA ENVIAR À API

    const response = {

        nome: nome,
        email: email,
        empresa: empresa,
        nota: selectedScore,
        motivo: reason,
        comentario: comment,

        atendimento_consultor: atendimento,
        comprometimento_consultor: comprometimento,
        sugestao_melhoria: sugestao

    };

    // EVITA ENVIOS DUPLICADOS

    submitButton.disabled = true;
    submitButton.textContent = "Enviando...";

    try {

        // ENVIA OS DADOS PARA O BACKEND

        const resultado = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(response)

        });

        const dados = await resultado.json();

        // VERIFICA SE O CADASTRO FOI REALIZADO

        if (!resultado.ok) {
            throw new Error(dados.erro || "Erro ao enviar avaliação.");
        }

        console.log("Resposta cadastrada:", dados);

        console.log("Classificação NPS:", classification);

        // ALTERA A TELA SOMENTE APÓS SALVAR NO MYSQL

        form.style.display = "none";
        header.style.display = "none";
        success.style.display = "block";
        btnStart.style.display = "flex";

    } catch (erro) {

        console.error("Erro no envio:", erro);

        alert(
            "Não foi possível enviar sua avaliação. " +
            "Verifique sua conexão e tente novamente."
        );

    } finally {

        // LIBERA O BOTÃO NOVAMENTE

        submitButton.disabled = false;
        submitButton.textContent = "Enviar avaliação";

    }

});

// BOTÃO VOLTAR AO INÍCIO

startButton.addEventListener("click", function () {

    window.location.href = "./index.html";

});
