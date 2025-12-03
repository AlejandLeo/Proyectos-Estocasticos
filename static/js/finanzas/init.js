// // Inicialización específica para el proyecto de finanzas
// document.addEventListener('DOMContentLoaded', function() {
//     console.log('DOM cargado para proyecto Finanzas');
    
//     // 1. Inicializar movimiento browniano estándar
//     if (typeof generateBrownianMotion === 'function') {
//         console.log('Inicializando movimiento browniano...');
//         generateBrownianMotion();
//     }
    
//     // 2. Inicializar partículas
//     if (typeof initParticles === 'function') {
//         console.log('Inicializando partículas...');
//         initParticles();
//     }
    
//     // 3. Inicializar simulación GBM
//     if (typeof generateGBMSimulation === 'function') {
//         console.log('Inicializando simulación GBM...');
//         generateGBMSimulation();
//     }
    
//     // 4. Configurar event listeners para sliders
//     setupEventListeners();
    
//     // 5. Inicializar ejemplo determinista/estocástico
//     setTimeout(() => {
//         if (typeof loadDeterministicStochasticExample === 'function') {
//             console.log('Cargando ejemplo determinista/estocástico...');
//             loadDeterministicStochasticExample();
//         }
//     }, 1000);
    
//     // 6. Forzar re-render de MathJax si existe
//     if (window.MathJax) {
//         MathJax.typesetPromise();
//     }
// });

// function setupEventListeners() {
//     // Sliders del primer simulador
//     const volatilitySlider = document.getElementById('volatility');
//     const volatilityValue = document.getElementById('volatility-value');
//     if (volatilitySlider && volatilityValue) {
//         volatilitySlider.addEventListener('input', function() {
//             volatilityValue.textContent = this.value;
//         });
//     }
    
//     const driftSlider = document.getElementById('drift');
//     const driftValue = document.getElementById('drift-value');
//     if (driftSlider && driftValue) {
//         driftSlider.addEventListener('input', function() {
//             driftValue.textContent = this.value;
//         });
//     }
    
//     // Sliders del simulador GBM
//     const gbmVolatilitySlider = document.getElementById('gbm-volatility');
//     const gbmVolatilityValue = document.getElementById('gbm-volatility-value');
//     if (gbmVolatilitySlider && gbmVolatilityValue) {
//         gbmVolatilitySlider.addEventListener('input', function() {
//             gbmVolatilityValue.textContent = this.value;
//         });
//     }
    
//     const gbmDriftSlider = document.getElementById('gbm-drift');
//     const gbmDriftValue = document.getElementById('gbm-drift-value');
//     if (gbmDriftSlider && gbmDriftValue) {
//         gbmDriftSlider.addEventListener('input', function() {
//             gbmDriftValue.textContent = this.value;
//         });
//     }
    
//     // Botón de ejemplo
//     const exampleRunBtn = document.getElementById('example-run');
//     if (exampleRunBtn) {
//         exampleRunBtn.addEventListener('click', function() {
//             if (typeof loadDeterministicStochasticExample === 'function') {
//                 loadDeterministicStochasticExample();
//             }
//         });
//     }
    
//     // Selector de ticker de ejemplo
//     const exampleTickerSelect = document.getElementById('example-ticker');
//     if (exampleTickerSelect) {
//         exampleTickerSelect.addEventListener('change', function() {
//             if (typeof loadDeterministicStochasticExample === 'function') {
//                 loadDeterministicStochasticExample();
//             }
//         });
//     }
// }



// Inicialización mejorada
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== INICIALIZACIÓN FINANZAS ===');
    
    // 1. Verificar que Plotly esté disponible
    if (typeof Plotly === 'undefined') {
        console.error('Plotly no está cargado!');
        // Cargar Plotly dinámicamente
        const script = document.createElement('script');
        script.src = 'https://cdn.plot.ly/plotly-2.24.1.min.js';
        script.onload = initializeSimulations;
        document.head.appendChild(script);
    } else {
        initializeSimulations();
    }
    
    function initializeSimulations() {
        console.log('Plotly cargado, inicializando simulaciones...');
        
        // 2. Inicializar simulaciones básicas
        setTimeout(() => {
            if (typeof generateBrownianMotion === 'function') {
                console.log('Iniciando movimiento browniano...');
                generateBrownianMotion();
            }
            
            if (typeof generateGBMSimulation === 'function') {
                console.log('Iniciando simulación GBM...');
                generateGBMSimulation();
            }
            
            // 3. Inicializar ejemplo determinista/estocástico después de 2 segundos
            setTimeout(() => {
                if (typeof loadDeterministicStochasticExample === 'function') {
                    console.log('Cargando ejemplo determinista/estocástico...');
                    loadDeterministicStochasticExample();
                }
            }, 2000);
        }, 500);
    }
    
    // 4. Configurar event listeners para los botones
    document.addEventListener('click', function(e) {
        // Botón "Cargar y Simular" de acciones reales
        if (e.target.closest('button') && e.target.closest('button').textContent.includes('Cargar y Simular')) {
            e.preventDefault();
            if (typeof loadStockDataAndSimulate === 'function') {
                console.log('Cargando datos de acciones...');
                loadStockDataAndSimulate();
            }
        }
    });
    
    // 5. Forzar re-render de gráficos si están vacíos
    setTimeout(checkEmptyCharts, 3000);
    
    function checkEmptyCharts() {
        const charts = [
            'deterministic-stochastic-chart',
            'stochastic-component-chart',
            'gbm-chart',
            'stock-chart',
            'brownian-chart'
        ];
        
        charts.forEach(chartId => {
            const el = document.getElementById(chartId);
            if (el && el.children.length === 0) {
                console.log(`Gráfico ${chartId} está vacío, intentando regenerar...`);
                
                if (chartId === 'deterministic-stochastic-chart' && 
                    typeof loadDeterministicStochasticExample === 'function') {
                    loadDeterministicStochasticExample();
                }
                else if (chartId === 'gbm-chart' && typeof generateGBMSimulation === 'function') {
                    generateGBMSimulation();
                }
                else if (chartId === 'brownian-chart' && typeof generateBrownianMotion === 'function') {
                    generateBrownianMotion();
                }
            }
        });
    }
});

// Función auxiliar para verificar si un gráfico está vacío
function isChartEmpty(chartId) {
    const el = document.getElementById(chartId);
    return el && el.children.length === 0;
}