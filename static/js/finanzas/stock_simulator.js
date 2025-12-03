// Simulador de precios de acciones con GBM
class StockSimulator {
    constructor() {
        this.historicalData = null;
        this.currentParams = null;
    }
    
    async loadStockData(ticker) {
        try {
            // Llamar al endpoint del backend para obtener datos reales
            const response = await fetch(`/finanzas/api/stock-data/${ticker}`);
            
            if (!response.ok) {
                throw new Error(`Error al obtener datos: ${response.statusText}`);
            }
            
            const data = await response.json();
            
            // Convertir datos al formato esperado
            const stockData = {
                ticker: data.ticker,
                currentPrice: data.currentPrice,
                history: data.historicalData.map(d => ({
                    date: new Date(d.date),
                    price: d.price
                })),
                params: {
                    mu: data.parameters.mu,
                    sigma: data.parameters.sigma,
                    muDaily: data.parameters.muDaily,
                    sigmaDaily: data.parameters.sigmaDaily
                }
            };
            
            this.historicalData = stockData;
            this.currentParams = {
                mu: data.parameters.mu,
                sigma: data.parameters.sigma,
                currentPrice: data.currentPrice,
                lastUpdate: data.parameters.lastUpdate
            };
            
            return stockData;
        } catch (error) {
            console.error('Error loading stock data:', error);
            // Fallback a datos mock si falla la API
            console.warn('Usando datos simulados como fallback');
            const mockData = this.generateMockData(ticker);
            this.historicalData = mockData;
            this.currentParams = this.calculateParameters(mockData);
            return mockData;
        }
    }
    
    generateMockData(ticker) {
        // Datos de ejemplo para diferentes acciones
        const stockParams = {
            'AAPL': { mu: 0.15, sigma: 0.25, price: 180 },
            'GOOGL': { mu: 0.12, sigma: 0.28, price: 2700 },
            'MSFT': { mu: 0.18, sigma: 0.22, price: 330 },
            'TSLA': { mu: 0.25, sigma: 0.45, price: 240 },
            'AMZN': { mu: 0.14, sigma: 0.30, price: 3500 },
            'META': { mu: 0.20, sigma: 0.35, price: 470 },
            'NVDA': { mu: 0.30, sigma: 0.40, price: 850 },
            'BTC-USD': { mu: 0.35, sigma: 0.65, price: 60000 }
        };
        
        const params = stockParams[ticker] || { mu: 0.1, sigma: 0.2, price: 100 };
        
        // Generar datos históricos ficticios (252 días = 1 año trading)
        const history = [];
        let price = params.price * 0.8; // Empezar un poco más bajo
        const dt = 1/252;
        
        for (let i = 0; i < 252; i++) {
            const dW = Math.sqrt(dt) * this.randn();
            price = price * Math.exp((params.mu - 0.5 * params.sigma * params.sigma) * dt + params.sigma * dW);
            history.push({
                date: new Date(Date.now() - (252 - i) * 24 * 60 * 60 * 1000),
                price: price
            });
        }
        
        return {
            ticker: ticker,
            currentPrice: params.price,
            history: history,
            params: params
        };
    }
    
    calculateParameters(data) {
        if (!data.history || data.history.length < 2) {
            return null;
        }
        
        const prices = data.history.map(d => d.price);
        const returns = [];
        
        for (let i = 1; i < prices.length; i++) {
            returns.push(Math.log(prices[i] / prices[i-1]));
        }
        
        const mu = this.mean(returns) * 252; // Anualizado
        const sigma = this.standardDeviation(returns) * Math.sqrt(252); // Anualizado
        
        return {
            mu: mu,
            sigma: sigma,
            currentPrice: data.currentPrice,
            lastUpdate: new Date().toLocaleDateString()
        };
    }
    
    geometricBrownianMotion(S0, mu, sigma, T, nSteps, nSimulations) {
        const dt = T / nSteps;
        const paths = new Array(nSimulations);
        const times = Array.from({length: nSteps + 1}, (_, i) => i * dt * 252); // Convertir a días
        
        for (let i = 0; i < nSimulations; i++) {
            const path = [S0];
            let price = S0;
            
            for (let j = 1; j <= nSteps; j++) {
                const dW = Math.sqrt(dt) * this.randn();
                price = price * Math.exp((mu - 0.5 * sigma * sigma) * dt + sigma * dW);
                path.push(price);
            }
            
            paths[i] = path;
        }
        
        return { times, paths };
    }
    
    async simulateStockPrice(params, days, nSimulations) {
        try {
            // Intentar usar el endpoint del backend para simulación más precisa
            const response = await fetch('/finanzas/api/simulate-gbm', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    S0: params.currentPrice,
                    mu: params.mu,
                    sigma: params.sigma,
                    days: days,
                    nSimulations: nSimulations,
                    timeSteps: days
                })
            });
            
            if (response.ok) {
                const data = await response.json();
                // Convertir tiempos a fechas
                const startDate = new Date();
                const times = data.times.map(t => {
                    const date = new Date(startDate);
                    date.setDate(date.getDate() + t);
                    return date;
                });
                
                return {
                    times: times,
                    paths: data.paths,
                    statistics: data.statistics
                };
            } else {
                throw new Error('Error en simulación del backend');
            }
        } catch (error) {
            console.warn('Usando simulación local:', error);
            // Fallback a simulación local
            const T = days / 252;
            const nSteps = days;
            const localSimulation = this.geometricBrownianMotion(
                params.currentPrice,
                params.mu,
                params.sigma,
                T,
                nSteps,
                nSimulations
            );
            
            const startDate = new Date();
            const times = localSimulation.times.map((t, index) => {
                const date = new Date(startDate);
                // t está en días de trading (aproximadamente 1 unidad = 1 día)
                date.setDate(date.getDate() + Math.round(t));
                return date;
            });
            
            return {
                times: times,
                paths: localSimulation.paths,
                statistics: null
            };
        }
    }
    
    calculateStatistics(finalPrices, confidenceLevel) {
        const sorted = [...finalPrices].sort((a, b) => a - b);
        const mean = this.mean(finalPrices);
        const std = this.standardDeviation(finalPrices);
        
        const alpha = (100 - confidenceLevel) / 100;
        const lowerIndex = Math.floor(alpha / 2 * sorted.length);
        const upperIndex = Math.ceil((1 - alpha / 2) * sorted.length);
        
        const profitProbability = finalPrices.filter(price => price > this.currentParams.currentPrice).length / finalPrices.length;
        const var95 = this.currentParams.currentPrice - sorted[Math.floor(0.05 * sorted.length)];
        
        return {
            mean: mean,
            std: std,
            confidenceInterval: [sorted[lowerIndex], sorted[upperIndex]],
            profitProbability: profitProbability,
            var: var95
        };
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

const stockSimulator = new StockSimulator();

// Funciones globales para la interfaz
async function loadStockDataAndSimulate() {
    const ticker = document.getElementById('stock-select').value;
    const days = parseInt(document.getElementById('forecast-days').value);
    const nSimulations = parseInt(document.getElementById('mc-simulations').value);
    const confidenceLevel = parseInt(document.getElementById('confidence-level').value);
    
    try {
        // Mostrar loading
        document.getElementById('current-price').textContent = 'Cargando...';
        document.getElementById('annual-return').textContent = 'Calculando...';
        document.getElementById('annual-volatility').textContent = 'Calculando...';
        
        const data = await stockSimulator.loadStockData(ticker);
        const simulation = await stockSimulator.simulateStockPrice(stockSimulator.currentParams, days, nSimulations);
        
        // Calcular estadísticas
        const finalPrices = simulation.paths.map(path => path[path.length - 1]);
        const stats = stockSimulator.calculateStatistics(finalPrices, confidenceLevel);
        
        // Si la simulación viene del backend, usar sus estadísticas
        if (simulation.statistics) {
            stats.mean = simulation.statistics.mean;
            stats.std = simulation.statistics.std;
            stats.min = simulation.statistics.min;
            stats.max = simulation.statistics.max;
            
            // Calcular intervalo de confianza desde percentiles
            if (confidenceLevel === 90) {
                stats.confidenceInterval = [
                    simulation.statistics.percentiles.p5,
                    simulation.statistics.percentiles.p95
                ];
            } else if (confidenceLevel === 95) {
                stats.confidenceInterval = [
                    simulation.statistics.percentiles.p5,
                    simulation.statistics.percentiles.p95
                ];
            } else if (confidenceLevel === 99) {
                // Aproximación para 99%
                const sorted = [...finalPrices].sort((a, b) => a - b);
                stats.confidenceInterval = [
                    sorted[Math.floor(0.005 * sorted.length)],
                    sorted[Math.ceil(0.995 * sorted.length)]
                ];
            }
        }
        
        // Actualizar parámetros
        updateStockParameters(stockSimulator.currentParams);
        updateForecastStats(stats, stockSimulator.currentParams.currentPrice);
        plotStockSimulation(data, simulation, stats, confidenceLevel);
        
    } catch (error) {
        alert('Error cargando datos: ' + error.message);
        console.error('Error completo:', error);
    }
}

function updateStockParameters(params) {
    document.getElementById('current-price').textContent = `$${params.currentPrice.toFixed(2)}`;
    document.getElementById('annual-return').textContent = `${(params.mu * 100).toFixed(2)}%`;
    document.getElementById('annual-volatility').textContent = `${(params.sigma * 100).toFixed(2)}%`;
    document.getElementById('last-update').textContent = params.lastUpdate;
}

function updateForecastStats(stats, currentPrice) {
    document.getElementById('expected-price').textContent = `$${stats.mean.toFixed(2)}`;
    document.getElementById('confidence-interval').textContent = `[$${stats.confidenceInterval[0].toFixed(2)}, $${stats.confidenceInterval[1].toFixed(2)}]`;
    document.getElementById('profit-probability').textContent = `${(stats.profitProbability * 100).toFixed(1)}%`;
    document.getElementById('var').textContent = `-$${stats.var.toFixed(2)}`;
}

function plotStockSimulation(historicalData, simulation, stats, confidenceLevel) {
    // Calcular fechas para el gráfico
    const lastHistoricalDate = historicalData.history[historicalData.history.length - 1].date;
    const futureDates = simulation.times;
    
    const historicalTrace = {
        x: historicalData.history.map(d => d.date),
        y: historicalData.history.map(d => d.price),
        type: 'scatter',
        mode: 'lines',
        name: 'Histórico',
        line: { color: '#4CAF50', width: 2 }
    };
    
    // Trazas de simulaciones (solo algunas para no saturar)
    const simulationTraces = [];
    const maxVisibleSimulations = 20;
    const step = Math.max(1, Math.floor(simulation.paths.length / maxVisibleSimulations));
    
    for (let i = 0; i < Math.min(maxVisibleSimulations, simulation.paths.length); i += step) {
        const idx = i * step;
        if (idx < simulation.paths.length) {
            simulationTraces.push({
                x: futureDates,
                y: simulation.paths[idx],
                type: 'scatter',
                mode: 'lines',
                name: `Simulación ${idx + 1}`,
                line: { color: 'rgba(33, 150, 243, 0.2)', width: 1 },
                showlegend: false
            });
        }
    }
    
    // Calcular percentiles para bandas de confianza
    const finalPrices = simulation.paths.map(path => path[path.length - 1]);
    const percentiles = calculatePercentiles(simulation.paths, confidenceLevel);
    const tailPercent = (100 - confidenceLevel) / 2;
    const lowerPercentLabel = `Percentil ${tailPercent % 1 === 0 ? tailPercent.toFixed(0) : tailPercent.toFixed(1)}%`;
    const upperPercentLabel = `Percentil ${(100 - tailPercent) % 1 === 0 ? (100 - tailPercent).toFixed(0) : (100 - tailPercent).toFixed(1)}%`;
    
    // Banda de confianza inferior
    const lowerBand = {
        x: futureDates,
        y: percentiles.lower,
        type: 'scatter',
        mode: 'lines',
        name: lowerPercentLabel,
        line: { color: 'rgba(255, 152, 0, 0.0)', width: 0 },
        fill: 'none',
        showlegend: true
    };
    
    // Banda de confianza superior
    const upperBand = {
        x: futureDates,
        y: percentiles.upper,
        type: 'scatter',
        mode: 'lines',
        name: upperPercentLabel,
        line: { color: 'rgba(255, 152, 0, 0.7)', width: 1.5, dash: 'dot' },
        fill: 'tonexty',
        fillcolor: 'rgba(255, 152, 0, 0.15)',
        showlegend: true
    };
    
    // Línea de precio actual
    const currentPriceTrace = {
        x: [lastHistoricalDate, futureDates[futureDates.length - 1]],
        y: [historicalData.currentPrice, historicalData.currentPrice],
        type: 'scatter',
        mode: 'lines',
        name: 'Precio Actual',
        line: { color: '#FF9800', width: 2, dash: 'dash' }
    };
    
    // Línea de precio esperado (promedio de todas las simulaciones en cada punto)
    const avgPath = [];
    for (let i = 0; i < futureDates.length; i++) {
        const sum = simulation.paths.reduce((total, path) => total + path[i], 0);
        avgPath.push(sum / simulation.paths.length);
    }
    
    const expectedPriceTrace = {
        x: futureDates,
        y: avgPath,
        type: 'scatter',
        mode: 'lines',
        name: 'Precio Esperado',
        line: { color: '#E91E63', width: 3 }
    };
    
    // Línea mediana
    const medianPath = [];
    for (let i = 0; i < futureDates.length; i++) {
        const pricesAtTime = simulation.paths.map(path => path[i]);
        pricesAtTime.sort((a, b) => a - b);
        medianPath.push(pricesAtTime[Math.floor(pricesAtTime.length / 2)]);
    }
    
    const medianTrace = {
        x: futureDates,
        y: medianPath,
        type: 'scatter',
        mode: 'lines',
        name: 'Mediana',
        line: { color: '#9C27B0', width: 2, dash: 'dot' }
    };
    
    const allTraces = [
        historicalTrace, 
        ...simulationTraces, 
        lowerBand,
        upperBand,
        currentPriceTrace, 
        expectedPriceTrace,
        medianTrace
    ];
    
    const layout = {
        title: {
            text: `Simulación GBM - ${historicalData.ticker} | Intervalo de Confianza ${confidenceLevel}%`,
            font: { color: '#ffffff', size: 18 }
        },
        xaxis: {
            title: { text: 'Fecha', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
        },
        yaxis: {
            title: { text: 'Precio ($)', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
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
    
    Plotly.react('stock-chart', allTraces, layout, {
        responsive: true,
        displayModeBar: true,
        displaylogo: false
    });
    
    // Crear gráfico adicional de distribución de precios finales
    plotPriceDistribution(finalPrices, historicalData.currentPrice, historicalData.ticker);
}

function calculatePercentiles(paths, confidenceLevel) {
    const alpha = (100 - confidenceLevel) / 100;
    const lowerPercentile = (alpha / 2) * 100;
    const upperPercentile = (1 - alpha / 2) * 100;
    
    const lower = [];
    const upper = [];
    const mean = [];
    
    for (let i = 0; i < paths[0].length; i++) {
        const pricesAtTime = paths.map(path => path[i]);
        pricesAtTime.sort((a, b) => a - b);
        
        const lowerPos = (lowerPercentile / 100) * (pricesAtTime.length - 1);
        const upperPos = (upperPercentile / 100) * (pricesAtTime.length - 1);
        const lowerIndex = Math.max(0, Math.floor(lowerPos));
        const upperIndex = Math.min(pricesAtTime.length - 1, Math.ceil(upperPos));
        
        lower.push(pricesAtTime[lowerIndex]);
        upper.push(pricesAtTime[upperIndex]);
        mean.push(pricesAtTime.reduce((sum, p) => sum + p, 0) / pricesAtTime.length);
    }
    
    return { lower, upper, mean };
}

function plotPriceDistribution(finalPrices, currentPrice, ticker) {
    // Crear contenedor para el histograma si no existe
    let histogramContainer = document.getElementById('price-distribution-chart');
    if (!histogramContainer) {
        histogramContainer = document.createElement('div');
        histogramContainer.id = 'price-distribution-chart';
        histogramContainer.className = 'chart';
        histogramContainer.style.marginTop = '20px';
        
        const stockChart = document.getElementById('stock-chart');
        stockChart.parentNode.insertBefore(histogramContainer, stockChart.nextSibling);
    }
    
    const histogramTrace = {
        x: finalPrices,
        type: 'histogram',
        name: 'Distribución de Precios Finales',
        marker: {
            color: 'rgba(33, 150, 243, 0.7)',
            line: {
                color: '#2196F3',
                width: 1
            }
        },
        nbinsx: 30
    };
    
    // Línea vertical para precio actual
    const currentPriceLine = {
        x: [currentPrice, currentPrice],
        y: [0, Math.max(...finalPrices)],
        type: 'scatter',
        mode: 'lines',
        name: 'Precio Actual',
        line: { color: '#FF9800', width: 2, dash: 'dash' },
        xaxis: 'x',
        yaxis: 'y2'
    };
    
    // Línea vertical para precio esperado
    const meanPrice = finalPrices.reduce((sum, p) => sum + p, 0) / finalPrices.length;
    const expectedPriceLine = {
        x: [meanPrice, meanPrice],
        y: [0, Math.max(...finalPrices)],
        type: 'scatter',
        mode: 'lines',
        name: 'Precio Esperado',
        line: { color: '#E91E63', width: 2 },
        xaxis: 'x',
        yaxis: 'y2'
    };
    
    const layout = {
        title: {
            text: `Distribución de Precios Finales - ${ticker}`,
            font: { color: '#ffffff', size: 16 }
        },
        xaxis: {
            title: { text: 'Precio Final ($)', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
        },
        yaxis: {
            title: { text: 'Frecuencia', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
        },
        plot_bgcolor: '#2d2d2d',
        paper_bgcolor: '#2d2d2d',
        showlegend: true,
        legend: {
            font: { color: '#cccccc' },
            bgcolor: 'rgba(0,0,0,0)'
        },
        shapes: [
            {
                type: 'line',
                x0: currentPrice,
                x1: currentPrice,
                y0: 0,
                y1: 1,
                xref: 'x',
                yref: 'paper',
                line: { color: '#FF9800', width: 2, dash: 'dash' }
            },
            {
                type: 'line',
                x0: meanPrice,
                x1: meanPrice,
                y0: 0,
                y1: 1,
                xref: 'x',
                yref: 'paper',
                line: { color: '#E91E63', width: 2 }
            }
        ],
        annotations: [
            {
                x: currentPrice,
                y: 1.02,
                xref: 'x',
                yref: 'paper',
                text: 'Precio actual',
                showarrow: false,
                font: { color: '#FF9800', size: 10 }
            },
            {
                x: meanPrice,
                y: 1.02,
                xref: 'x',
                yref: 'paper',
                text: 'Precio esperado',
                showarrow: false,
                font: { color: '#E91E63', size: 10 }
            }
        ],
        height: 350,
        margin: { l: 60, r: 40, t: 60, b: 60 }
    };
    
    Plotly.react(histogramContainer.id, [histogramTrace], layout, {
        responsive: true,
        displayModeBar: true,
        displaylogo: false
    });
}

function loadNumberInputValue(id, fallback) {
    const el = document.getElementById(id);
    if (!el) {
        return fallback;
    }
    const value = parseInt(el.value, 10);
    return Number.isFinite(value) ? value : fallback;
}

async function loadDeterministicStochasticExample(ticker) {
    const selectEl = document.getElementById('example-ticker');
    const statusEl = document.getElementById('example-status');
    const horizon = loadNumberInputValue('example-days', 90);
    const nSimulations = loadNumberInputValue('example-simulations', 200);
    const selectedTicker = ticker || (selectEl ? selectEl.value : 'AAPL');

    if (statusEl) {
        statusEl.textContent = 'Cargando datos y simulaciones...';
    }

    try {
        const data = await stockSimulator.loadStockData(selectedTicker);
        const params = { ...stockSimulator.currentParams };
        const simulation = await stockSimulator.simulateStockPrice(stockSimulator.currentParams, horizon, nSimulations);

        const times = simulation.times;
        const baseDate = times[0] instanceof Date ? times[0] : new Date();
        const futureDates = times.map((time, idx) => {
            if (time instanceof Date) {
                return time;
            }
            const date = new Date(baseDate);
            date.setDate(date.getDate() + Math.round(time));
            return date;
        });

        const daysElapsed = futureDates.map(date => (date - futureDates[0]) / (1000 * 60 * 60 * 24));
        const deterministicTrend = daysElapsed.map(days => params.currentPrice * Math.exp(params.mu * (days / 252)));

        const averagePath = futureDates.map((_, idx) => {
            return simulation.paths.reduce((sum, path) => sum + path[idx], 0) / simulation.paths.length;
        });

        const samplePath = simulation.paths[0] ? [...simulation.paths[0]] : [...deterministicTrend];
        const stochasticDiffPercent = samplePath.map((value, idx) => {
            const deterministic = deterministicTrend[idx];
            if (!deterministic) {
                return 0;
            }
            return ((value - deterministic) / deterministic) * 100;
        });

        const historicalWindow = data.history.slice(-Math.min(data.history.length, horizon * 2));

        plotDeterministicVsStochastic(
            historicalWindow,
            futureDates,
            deterministicTrend,
            averagePath,
            samplePath,
            selectedTicker
        );

        plotStochasticDeviation(futureDates, stochasticDiffPercent, selectedTicker);

        const deterministicFinal = deterministicTrend[deterministicTrend.length - 1];
        const simulatedFinal = samplePath[samplePath.length - 1];
        const deviation = simulatedFinal - deterministicFinal;
        const deviationPercent = (deviation / deterministicFinal) * 100;

        updateExampleStats(params, deterministicFinal, simulatedFinal, deviation, deviationPercent);

        if (statusEl) {
            statusEl.textContent = `Ejemplo actualizado para ${selectedTicker} | Horizonte: ${horizon} días | Simulaciones: ${nSimulations}`;
        }
    } catch (error) {
        console.error('Error en el ejemplo determinista/estocástico:', error);
        if (statusEl) {
            statusEl.textContent = `Error al cargar el ejemplo: ${error.message}`;
        }
    }
}

function plotDeterministicVsStochastic(historicalData, futureDates, deterministicTrend, averagePath, samplePath, ticker) {
    const historicalTrace = {
        x: historicalData.map(d => d.date),
        y: historicalData.map(d => d.price),
        type: 'scatter',
        mode: 'lines',
        name: 'Histórico reciente',
        line: { color: '#4CAF50', width: 2 }
    };

    const deterministicTrace = {
        x: futureDates,
        y: deterministicTrend,
        type: 'scatter',
        mode: 'lines',
        name: 'Componente determinista (E[S_t])',
        line: { color: '#FFB74D', width: 3, dash: 'dash' }
    };

    const averageTrace = {
        x: futureDates,
        y: averagePath,
        type: 'scatter',
        mode: 'lines',
        name: 'Promedio Monte Carlo',
        line: { color: '#F06292', width: 2.5 }
    };

    const sampleTrace = {
        x: futureDates,
        y: samplePath,
        type: 'scatter',
        mode: 'lines',
        name: 'Trayectoria simulada',
        line: { color: '#42A5F5', width: 2 }
    };

    const layout = {
        title: {
            text: `Determinista vs Estocástico - ${ticker}`,
            font: { color: '#ffffff', size: 18 }
        },
        xaxis: {
            title: { text: 'Fecha', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
        },
        yaxis: {
            title: { text: 'Precio ($)', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
        },
        plot_bgcolor: '#2d2d2d',
        paper_bgcolor: '#2d2d2d',
        showlegend: true,
        legend: {
            font: { color: '#cccccc' },
            bgcolor: 'rgba(0,0,0,0)'
        },
        height: 450,
        margin: { l: 60, r: 40, t: 60, b: 60 }
    };

    Plotly.react('deterministic-stochastic-chart', [historicalTrace, deterministicTrace, averageTrace, sampleTrace], layout, {
        responsive: true,
        displayModeBar: true,
        displaylogo: false
    });
}

function plotStochasticDeviation(futureDates, stochasticDiffPercent, ticker) {
    const deviationTrace = {
        x: futureDates,
        y: stochasticDiffPercent,
        type: 'scatter',
        mode: 'lines',
        name: 'Desviación estocástica (%)',
        line: { color: '#00BCD4', width: 2 },
        fill: 'tozeroy',
        fillcolor: 'rgba(0, 188, 212, 0.2)'
    };

    const layout = {
        title: {
            text: `Aporte Estocástico sobre la Tendencia - ${ticker}`,
            font: { color: '#ffffff', size: 16 }
        },
        xaxis: {
            title: { text: 'Fecha', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
        },
        yaxis: {
            title: { text: 'Desviación (%)', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            zeroline: true,
            zerolinecolor: '#999',
            showgrid: true
        },
        plot_bgcolor: '#2d2d2d',
        paper_bgcolor: '#2d2d2d',
        showlegend: true,
        legend: {
            font: { color: '#cccccc' },
            bgcolor: 'rgba(0,0,0,0)'
        },
        height: 300,
        margin: { l: 60, r: 40, t: 50, b: 50 }
    };

    Plotly.react('stochastic-component-chart', [deviationTrace], layout, {
        responsive: true,
        displayModeBar: true,
        displaylogo: false
    });
}

function updateExampleStats(params, deterministicFinal, simulatedFinal, deviation, deviationPercent) {
    const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = text;
        }
    };

    setText('example-drift-final', `$${deterministicFinal.toFixed(2)}`);
    setText('example-random-final', `$${simulatedFinal.toFixed(2)}`);
    setText('example-deviation', `${deviation >= 0 ? '+' : ''}$${deviation.toFixed(2)}`);
    setText('example-deviation-percent', `${deviationPercent >= 0 ? '+' : ''}${deviationPercent.toFixed(2)}%`);
    setText('example-mu', `${(params.mu * 100).toFixed(2)}%`);
    setText('example-sigma', `${(params.sigma * 100).toFixed(2)}%`);
}

function resetStockSimulation() {
    document.getElementById('stock-select').value = 'AAPL';
    document.getElementById('forecast-days').value = 30;
    document.getElementById('mc-simulations').value = 100;
    document.getElementById('confidence-level').value = '95';
    
    // Limpiar displays
    document.getElementById('current-price').textContent = '-';
    document.getElementById('annual-return').textContent = '-';
    document.getElementById('annual-volatility').textContent = '-';
    document.getElementById('last-update').textContent = '-';
    
    document.getElementById('expected-price').textContent = '-';
    document.getElementById('confidence-interval').textContent = '-';
    document.getElementById('profit-probability').textContent = '-';
    document.getElementById('var').textContent = '-';
    
    // Limpiar gráfico
    Plotly.purge('stock-chart');
}