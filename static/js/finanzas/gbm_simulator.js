// Simulador de Movimiento Browniano Geométrico
class GBMSimulator {
    constructor() {
        this.currentSimulation = null;
        this.colorPalette = [
            '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
            '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
            '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#D7BDE2',
            '#F9E79F', '#A9DFBF', '#F5B7B1', '#AED6F1', '#E8DAEF'
        ];
    }
    
    geometricBrownianMotion(S0, mu, sigma, T, nSteps, nSimulations) {
        const dt = T / nSteps;
        const paths = new Array(nSimulations);
        const times = Array.from({length: nSteps + 1}, (_, i) => i);
        
        for (let i = 0; i < nSimulations; i++) {
            const path = [S0];
            let price = S0;
            
            for (let j = 1; j <= nSteps; j++) {
                const dW = Math.sqrt(dt) * this.randn();
                // Fórmula GBM: S(t) = S(0) * exp((μ - σ²/2)t + σW(t))
                price = S0 * Math.exp(
                    (mu - 0.5 * sigma * sigma) * (j * dt) + 
                    sigma * Math.sqrt(j * dt) * this.randn()
                );
                path.push(price);
            }
            
            paths[i] = path;
        }
        
        return { times, paths };
    }
    
    simulate(S0, mu, sigma, timeSteps, nSimulations) {
        const T = 1; // 1 año para la simulación
        return this.geometricBrownianMotion(S0, mu, sigma, T, timeSteps, nSimulations);
    }
    
    calculateStatistics(paths, S0) {
        const finalPrices = paths.map(path => path[path.length - 1]);
        const mean = this.mean(finalPrices);
        const std = this.standardDeviation(finalPrices);
        const profitProbability = finalPrices.filter(price => price > S0).length / finalPrices.length;
        const sharpe = (mean - S0) / std;
        
        return {
            expectedPrice: mean,
            volatility: std,
            profitProbability: profitProbability,
            sharpeRatio: sharpe,
            minPrice: Math.min(...finalPrices),
            maxPrice: Math.max(...finalPrices)
        };
    }
    
    getColor(index) {
        return this.colorPalette[index % this.colorPalette.length];
    }
    
    // Funciones auxiliares
    randn() {
        let u = 0, v = 0;
        while(u === 0) u = Math.random();
        while(v === 0) v = Math.random();
        return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    }
    
    mean(values) {
        return values.reduce((sum, val) => sum + val, 0) / values.length;
    }
    
    standardDeviation(values) {
        const avg = this.mean(values);
        const squareDiffs = values.map(value => Math.pow(value - avg, 2));
        const avgSquareDiff = this.mean(squareDiffs);
        return Math.sqrt(avgSquareDiff);
    }
}

const gbmSimulator = new GBMSimulator();

// Funciones globales para la interfaz
function generateGBMSimulation() {
    const timeSteps = parseInt(document.getElementById('gbm-time-steps').value);
    const volatility = parseFloat(document.getElementById('gbm-volatility').value);
    const drift = parseFloat(document.getElementById('gbm-drift').value);
    const initialPrice = parseFloat(document.getElementById('gbm-initial-price').value);
    const nSimulations = parseInt(document.getElementById('gbm-simulations').value);
    
    const simulation = gbmSimulator.simulate(initialPrice, drift, volatility, timeSteps, nSimulations);
    const stats = gbmSimulator.calculateStatistics(simulation.paths, initialPrice);
    
    gbmSimulator.currentSimulation = simulation;
    
    updateGBMStats(stats);
    plotGBMSimulation(simulation, initialPrice, nSimulations);
}

function updateGBMStats(stats) {
    document.getElementById('gbm-expected-price').textContent = `$${stats.expectedPrice.toFixed(2)}`;
    document.getElementById('gbm-final-vol').textContent = `${(stats.volatility/stats.expectedPrice * 100).toFixed(1)}%`;
    document.getElementById('gbm-profit-prob').textContent = `${(stats.profitProbability * 100).toFixed(1)}%`;
    document.getElementById('gbm-sharpe').textContent = stats.sharpeRatio.toFixed(3);
}

function plotGBMSimulation(simulation, initialPrice, nSimulations) {
    const traces = [];
    
    // Trazas de simulaciones con colores diferentes
    const maxVisible = Math.min(20, nSimulations); // Máximo 20 trayectorias visibles
    
    for (let i = 0; i < maxVisible; i++) {
        if (i < simulation.paths.length) {
            const color = gbmSimulator.getColor(i);
            traces.push({
                x: simulation.times,
                y: simulation.paths[i],
                type: 'scatter',
                mode: 'lines',
                name: `Trayectoria ${i + 1}`,
                line: { 
                    color: color, 
                    width: 1.5,
                    opacity: 0.8
                },
                showlegend: true
            });
        }
    }
    
    // Línea de precio inicial (naranja)
    traces.push({
        x: [simulation.times[0], simulation.times[simulation.times.length - 1]],
        y: [initialPrice, initialPrice],
        type: 'scatter',
        mode: 'lines',
        name: 'Precio Inicial',
        line: { 
            color: '#FF9800', 
            width: 3, 
            dash: 'dash' 
        }
    });
    
    // Calcular precio esperado
    const finalPrices = simulation.paths.map(path => path[path.length - 1]);
    const expectedPrice = finalPrices.reduce((sum, price) => sum + price, 0) / finalPrices.length;
    
    // Línea de precio esperado (verde)
    traces.push({
        x: [simulation.times[0], simulation.times[simulation.times.length - 1]],
        y: [initialPrice, expectedPrice],
        type: 'scatter',
        mode: 'lines',
        name: 'Tendencia Esperada',
        line: { 
            color: '#4CAF50', 
            width: 3 
        }
    });
    
    // Línea de promedio de todas las simulaciones (azul)
    const avgPath = [];
    for (let i = 0; i < simulation.times.length; i++) {
        const sum = simulation.paths.reduce((total, path) => total + path[i], 0);
        avgPath.push(sum / simulation.paths.length);
    }
    
    traces.push({
        x: simulation.times,
        y: avgPath,
        type: 'scatter',
        mode: 'lines',
        name: 'Promedio de Simulaciones',
        line: { 
            color: '#2196F3', 
            width: 3,
            dash: 'dot'
        }
    });
    
    const layout = {
        title: {
            text: 'Movimiento Browniano Geométrico - Simulación de Precios',
            font: { color: '#ffffff', size: 18 }
        },
        xaxis: {
            title: { text: 'Tiempo (pasos)', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true,
            zeroline: true,
            zerolinecolor: '#666'
        },
        yaxis: {
            title: { text: 'Precio ($)', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true,
            zeroline: true,
            zerolinecolor: '#666'
        },
        plot_bgcolor: '#2d2d2d',
        paper_bgcolor: '#2d2d2d',
        showlegend: true,
        legend: {
            font: { color: '#cccccc', size: 10 },
            bgcolor: 'rgba(45, 45, 45, 0.8)',
            bordercolor: '#444',
            borderwidth: 1,
            orientation: 'v',
            x: 1.05,
            xanchor: 'left',
            y: 1,
            yanchor: 'top'
        },
        height: 500,
        margin: { l: 60, r: 150, t: 60, b: 60 }
    };
    
    const config = {
        responsive: true,
        displayModeBar: true,
        displaylogo: false,
        modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d']
    };
    
    Plotly.react('gbm-chart', traces, layout, config);
}

function resetGBMSimulation() {
    document.getElementById('gbm-time-steps').value = 100;
    document.getElementById('gbm-volatility').value = 0.2;
    document.getElementById('gbm-drift').value = 0.1;
    document.getElementById('gbm-initial-price').value = 100;
    document.getElementById('gbm-simulations').value = 10;
    document.getElementById('gbm-volatility-value').textContent = '0.2';
    document.getElementById('gbm-drift-value').textContent = '0.1';
    
    document.getElementById('gbm-expected-price').textContent = '-';
    document.getElementById('gbm-final-vol').textContent = '-';
    document.getElementById('gbm-profit-prob').textContent = '-';
    document.getElementById('gbm-sharpe').textContent = '-';
    
    Plotly.purge('gbm-chart');
}