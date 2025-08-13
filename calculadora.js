document.addEventListener('DOMContentLoaded', () => {
    const tabelaBody = document.querySelector('#tabela-resultados tbody');
    const adicionarExpertBtn = document.getElementById('adicionar-expert');
    let expertCount = 0;

    const url_regras = 'calculadora.csv'; 

    let regras = {
        regrasRetidos: [],
        regrasCancelamento: [],
        regrasRechamada: [],
        regrasTicket: []
    };

    async function carregarRegras() {
        try {
            const response = await fetch(url_regras);
            if (!response.ok) {
                throw new Error('Não foi possível carregar o arquivo calculadora.csv. Por favor, inicie um servidor local.');
            }
            const data = await response.text();
            regras = parseCSV(data);
            
            if (Object.values(regras).every(arr => arr.length === 0)) {
                 throw new Error('Nenhuma regra de cálculo foi encontrada no arquivo CSV. Verifique a formatação.');
            }
            
            adicionarExpert();

        } catch (error) {
            console.error('Falha ao carregar as regras:', error);
            alert(`Erro ao carregar as regras de cálculo: ${error.message}`);
        }
    }

    function cleanAndParse(value) {
        const cleaned = value.replace(/\s/g, '').replace('R$', '').replace('%', '').replace(',', '.').trim();
        return parseFloat(cleaned);
    }

    function parseCSV(csvText) {
        const parsedRegras = {
            regrasRetidos: [],
            regrasCancelamento: [],
            regrasRechamada: [],
            regrasTicket: []
        };
        const lines = csvText.split('\n');
        let currentRegra = null;
        let deIndex = -1, ateIndex = -1, baseIndex = -1;
        let parsingData = false;

        for (const line of lines) {
            const lineUpper = line.toUpperCase().trim();
            if (lineUpper.startsWith('RETIDOS')) {
                currentRegra = parsedRegras.regrasRetidos;
                parsingData = false;
                continue;
            } else if (lineUpper.startsWith('TAXA DE CANCELAMENTO')) {
                currentRegra = parsedRegras.regrasCancelamento;
                parsingData = false;
                continue;
            } else if (lineUpper.startsWith('RECHAMADA')) {
                currentRegra = parsedRegras.regrasRechamada;
                parsingData = false;
                continue;
            } else if (lineUpper.startsWith('TICKET')) {
                currentRegra = parsedRegras.regrasTicket;
                parsingData = false;
                continue;
            }
            
            if (currentRegra) {
                const values = line.split(';');
                if (!parsingData) {
                    deIndex = values.findIndex(v => v.trim().toUpperCase() === 'DE');
                    ateIndex = values.findIndex(v => v.trim().toUpperCase() === 'ATÉ');
                    baseIndex = values.findIndex(v => v.trim().toUpperCase() === 'RV' || v.trim().toUpperCase() === 'BONUS');
                    
                    if (deIndex !== -1 && ateIndex !== -1 && baseIndex !== -1) {
                        parsingData = true;
                    }
                    continue;
                }
                
                if (parsingData) {
                    const de = values[deIndex] ? cleanAndParse(values[deIndex]) : NaN;
                    const ate = values[ateIndex] ? cleanAndParse(values[ateIndex]) : NaN;
                    const base = values[baseIndex] ? cleanAndParse(values[baseIndex]) : NaN;
                    
                    if (!isNaN(de) && !isNaN(ate) && !isNaN(base)) {
                        currentRegra.push({ de, ate, base });
                    }
                }
            }
        }
        return parsedRegras;
    }

    function calcularBase(valor, regras) {
        if (!regras || regras.length === 0) return 0;
        for (const regra of regras) {
            if (valor >= regra.de && valor <= regra.ate) {
                return regra.base;
            }
        }
        return 0;
    }

    function recalcularLinha(idLinha) {
        const linha = document.getElementById(`linha-${idLinha}`);
        const elegiveis = parseFloat(linha.querySelector('.elegiveis-input').value) || 0;
        const retidos = parseFloat(linha.querySelector('.retidos-input').value) || 0;
        const canceladas = parseFloat(linha.querySelector('.canceladas-input').value) || 0;
        const rechamadaPctInput = parseFloat(linha.querySelector('.rechamada-input').value) || 0;
        const ticketR$Input = parseFloat(linha.querySelector('.ticket-input').value) || 0;
        
        const campoPorcentagemRetencao = linha.querySelector('.porcentagem-retencao-output');
        const campoPorcentagemCancelamento = linha.querySelector('.porcentagem-cancelamento-output');
        const campoTotalRv = linha.querySelector('.total-rv-output');
        
        const porcentagemRetencao = elegiveis > 0 ? (retidos / elegiveis) * 100 : 0;
        const porcentagemCancelamento = elegiveis > 0 ? (canceladas / elegiveis) * 100 : 0;
        
        const baseRetidos = calcularBase(retidos, regras.regrasRetidos);
        let bonusCancelamentoCoef = 0;
        let bonusRechamadaCoef = 0;
        let bonusTicketCoef = 0;

        if (retidos >= 200) {
            const bonusLookupCancelamento = calcularBase(porcentagemCancelamento, regras.regrasCancelamento);
            bonusCancelamentoCoef = bonusLookupCancelamento > 0 ? (bonusLookupCancelamento / 100) * 0.5 : 0;
            
            const bonusLookupRechamada = calcularBase(rechamadaPctInput, regras.regrasRechamada);
            bonusRechamadaCoef = bonusLookupRechamada > 0 ? (bonusLookupRechamada / 100) : 0;
            
            const bonusLookupTicket = calcularBase(ticketR$Input, regras.regrasTicket);
            bonusTicketCoef = bonusLookupTicket > 0 ? (bonusLookupTicket / 100) : 0;
        }
        
        const totalBonusCoef = bonusCancelamentoCoef + bonusRechamadaCoef + bonusTicketCoef;
        const totalRv = baseRetidos * (1 + totalBonusCoef);
        
        campoPorcentagemRetencao.textContent = `${porcentagemRetencao.toFixed(2).replace('.', ',')}%`;
        campoPorcentagemCancelamento.textContent = `${porcentagemCancelamento.toFixed(2).replace('.', ',')}%`;
        campoTotalRv.textContent = `R$ ${totalRv.toFixed(2).replace('.', ',')}`;
    }
    
    function removerLinha(idLinha) {
        const linha = document.getElementById(`linha-${idLinha}`);
        if (linha) {
            linha.remove();
        }
    }

    function adicionarExpert() {
        expertCount++;
        const novaLinha = document.createElement('tr');
        novaLinha.id = `linha-${expertCount}`;

        novaLinha.innerHTML = `
            <td><input type="text" class="expert-name-input" placeholder="Nome do Expert"></td>
            <td><input type="number" class="atendidas-input" id="atendidas-${expertCount}"></td>
            <td><input type="number" class="elegiveis-input" id="elegiveis-${expertCount}"></td>
            <td><input type="number" class="retidos-input" id="retidos-${expertCount}"></td>
            <td class="output-field porcentagem-retencao-output">0,00%</td>
            <td><input type="number" class="canceladas-input" id="canceladas-${expertCount}"></td>
            <td class="output-field porcentagem-cancelamento-output">0,00%</td>
            <td><input type="number" class="rechamada-input" id="rechamada-${expertCount}"></td>
            <td><input type="number" class="ticket-input" id="ticket-${expertCount}"></td>
            <td class="output-total total-rv-output">R$ 0,00</td>
            <td><span class="remover-linha">❌</span></td>
        `;
        tabelaBody.appendChild(novaLinha);

        const inputs = novaLinha.querySelectorAll('input');
        inputs.forEach(input => {
            input.addEventListener('input', () => recalcularLinha(expertCount));
        });
        
        const removerBotao = novaLinha.querySelector('.remover-linha');
        removerBotao.addEventListener('click', () => removerLinha(expertCount));
    }

    adicionarExpertBtn.addEventListener('click', adicionarExpert);

    carregarRegras();
});