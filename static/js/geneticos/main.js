// Sistema de Análisis Genético
class AnalizadorGenetico {
    constructor() {
        this.datosSecuencia = null;
        this.matricesTransicion = null;
        this.resultadosMarkov = null;
        this.resultadosEvolucion = null;
        this.curvasEvolucion = null;
        this.baseURL = '/geneticos/api';
    }
    
    // ==================== MÉTODOS PRINCIPALES ====================
    
    async cargarDatosSecuencia() {
        try {
            const response = await fetch(`${this.baseURL}/datos-secuencia`);
            const data = await response.json();
            
            if (data.status === 'success') {
                this.datosSecuencia = data;
                this.mostrarComposicionBases(data);
                this.mostrarEstadisticasSecuencia(data);
                return data;
            }
            throw new Error('Error en respuesta API');
        } catch (error) {
            console.error('Error cargando datos:', error);
            this.mostrarError('datos-secuencia', error.message);
            return null;
        }
    }
    
    async cargarMatricesTransicion() {
        try {
            const response = await fetch(`${this.baseURL}/matrices-transicion`);
            const data = await response.json();
            
            if (data.status === 'success') {
                this.matricesTransicion = data;
                return data;
            }
            throw new Error('Error en respuesta API');
        } catch (error) {
            console.error('Error cargando matrices:', error);
            return null;
        }
    }
    
    // async simularMarkov(orden, longitud) {
    //     try {
    //         const response = await fetch(`${this.baseURL}/simular-markov`, {
    //             method: 'POST',
    //             headers: { 'Content-Type': 'application/json' },
    //             body: JSON.stringify({ orden, longitud })
    //         });
            
    //         const data = await response.json();
            
    //         if (data.status === 'success') {
    //             this.resultadosMarkov = data;
    //             this.mostrarSecuenciaSimulada(data);
    //             this.mostrarComparacionFrecuencias(data);
                
    //             // Cargar y mostrar matriz correspondiente
    //             const tipoMatriz = document.getElementById('tipo-matriz').value;
    //             if (tipoMatriz === '1') {
    //                 this.mostrarMatriz1erOrden();
    //             } else {
    //                 this.mostrarMatriz2doOrden();
    //             }
                
    //             return data;
    //         }
    //         throw new Error('Error en simulación Markov');
    //     } catch (error) {
    //         console.error('Error en simulación:', error);
    //         this.mostrarError('markov', error.message);
    //         return null;
    //     }
    // }

    async simularMarkov(orden, longitud) {
        try {
            console.log(`Enviando simulación: orden=${orden}, longitud=${longitud}`);
            
            const response = await fetch(`${this.baseURL}/simular-markov`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    orden: parseInt(orden), 
                    longitud: parseInt(longitud) 
                })
            });
            
            console.log(`Respuesta status: ${response.status}`);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('Error response:', errorText);
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            console.log('Datos recibidos:', data);
            
            if (data.status === 'success') {
                this.resultadosMarkov = data;
                this.mostrarSecuenciaSimulada(data);
                this.mostrarComparacionFrecuencias(data);
                
                // Cargar y mostrar matriz correspondiente
                const tipoMatriz = document.getElementById('tipo-matriz').value;
                if (tipoMatriz === '1') {
                    await this.mostrarMatriz1erOrden();
                } else {
                    await this.mostrarMatriz2doOrden();
                }
                
                // Mostrar mensaje de éxito
                this.mostrarExito('markov', `Simulación completada: ${data.longitud} bases generadas`);
                
                return data;
            } else {
                throw new Error(data.message || 'Error desconocido en la simulación');
            }
            
        } catch (error) {
            console.error('Error en simulación:', error);
            this.mostrarError('markov', `Error: ${error.message}`);
            
            // Intentar usar datos de ejemplo si falla
            this.usarDatosEjemploMarkov(orden, longitud);
            return null;
        }
    }

    usarDatosEjemploMarkov(orden, longitud) {
        console.log('Usando datos de ejemplo para Markov');
        
        // Generar secuencia de ejemplo
        const bases = ['A', 'C', 'G', 'U'];
        let sim_seq = '';
        
        for (let i = 0; i < longitud; i++) {
            sim_seq += bases[Math.floor(Math.random() * 4)];
        }
        
        const counts = {};
        bases.forEach(b => counts[b] = Math.floor(longitud / 4));
        
        const data = {
            status: 'success',
            secuencia: sim_seq.substring(0, 200) + "...",
            longitud: longitud,
            orden: orden,
            conteos: counts,
            frecuencias: { 'A': 0.25, 'C': 0.25, 'G': 0.25, 'U': 0.25 },
            nota: 'Datos de ejemplo (distribución uniforme)'
        };
        
        this.resultadosMarkov = data;
        this.mostrarSecuenciaSimulada(data);
        this.mostrarComparacionFrecuencias(data);
        this.mostrarMatrizEjemplo();
    }

    mostrarMatrizEjemplo() {
        const bases = ['A', 'C', 'G', 'U'];
        const matriz = [];
        
        for (let i = 0; i < 4; i++) {
            const fila = [];
            for (let j = 0; j < 4; j++) {
                fila.push(0.25);
            }
            matriz.push(fila);
        }
        
        const trace = {
            z: matriz,
            x: bases,
            y: bases,
            type: 'heatmap',
            colorscale: 'Viridis',
            showscale: true
        };
        
        const layout = {
            title: 'Matriz de Transición - Ejemplo (Uniforme)',
            xaxis: { title: 'Base siguiente' },
            yaxis: { title: 'Base actual' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 400
        };
        
        Plotly.newPlot('grafico-matriz-markov', [trace], layout);
    }

    mostrarExito(tipo, mensaje) {
        const contenedores = {
            'markov': 'secuencia-simulada',
            'evolucion': 'metricas-evolucion'
        };
        
        const contenedor = contenedores[tipo];
        if (contenedor) {
            const el = document.getElementById(contenedor);
            if (el) {
                const successDiv = document.createElement('div');
                successDiv.className = 'alert alert-success mt-2';
                successDiv.innerHTML = `<i class="fas fa-check-circle me-2"></i>${mensaje}`;
                el.appendChild(successDiv);
                
                // Remover después de 3 segundos
                setTimeout(() => successDiv.remove(), 3000);
            }
        }
    }
    async simularEvolucion(modelo, tiempo, mu, kappa) {
        try {
            const response = await fetch(`${this.baseURL}/modelos-evolutivos`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    modelo: modelo,
                    tiempo: tiempo,
                    mu: mu,
                    kappa: kappa
                })
            });
            
            const data = await response.json();
            
            if (data.status === 'success') {
                this.resultadosEvolucion = data;
                this.mostrarMatricesEvolucion(data);
                this.mostrarMetricasEvolucion(data);
                return data;
            }
            throw new Error('Error en simulación evolutiva');
        } catch (error) {
            console.error('Error en evolución:', error);
            this.mostrarError('evolucion', error.message);
            return null;
        }
    }
    
    async compararTodosModelos() {
        try {
            const response = await fetch(`${this.baseURL}/comparar-modelos`);
            const data = await response.json();
            
            if (data.status === 'success') {
                this.mostrarComparacionModelos(data);
                return data;
            }
            throw new Error('Error comparando modelos');
        } catch (error) {
            console.error('Error en comparación:', error);
            this.mostrarError('comparacion', error.message);
            return null;
        }
    }
    
    async generarCurvasEvolucion() {
        try {
            const response = await fetch(`${this.baseURL}/curvas-evolucion`);
            const data = await response.json();
            
            if (data.status === 'success') {
                this.curvasEvolucion = data;
                this.mostrarCurvasFrecuencias(data);
                this.mostrarCurvasDistancia(data);
                return data;
            }
            throw new Error('Error generando curvas');
        } catch (error) {
            console.error('Error en curvas:', error);
            this.mostrarError('curvas', error.message);
            return null;
        }
    }
    
    // ==================== MÉTODOS DE VISUALIZACIÓN ====================
    
    mostrarComposicionBases(datos) {
        const trace = {
            x: Object.keys(datos.conteos),
            y: Object.values(datos.conteos),
            type: 'bar',
            name: 'Conteo',
            marker: {
                color: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4'],
                line: { width: 2, color: '#333' }
            }
        };
        
        const layout = {
            title: 'Composición Nucleotídica del SARS-CoV-2',
            xaxis: { title: 'Nucleótido' },
            yaxis: { title: 'Cantidad' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 400
        };
        
        Plotly.newPlot('grafico-composicion', [trace], layout);
    }
    
    mostrarEstadisticasSecuencia(datos) {
        const html = `
            <div class="row text-center">
                <div class="col-md-6">
                    <h3>${datos.longitud.toLocaleString()}</h3>
                    <p>Longitud total</p>
                </div>
                <div class="col-md-6">
                    <h3>${Object.keys(datos.conteos).length}</h3>
                    <p>Tipos de bases</p>
                </div>
            </div>
            <div class="mt-3">
                <h5>Frecuencias:</h5>
                <ul class="list-unstyled">
                    ${Object.entries(datos.frecuencias).map(([base, freq]) => `
                        <li><strong>${base}:</strong> ${(freq * 100).toFixed(2)}%</li>
                    `).join('')}
                </ul>
            </div>
        `;
        
        document.getElementById('estadisticas-secuencia').innerHTML = html;
        document.getElementById('muestra-secuencia').textContent = datos.muestra_secuencia;
    }
    
    mostrarSecuenciaSimulada(datos) {
        const container = document.getElementById('secuencia-simulada');
        container.innerHTML = `
            <div class="mb-2">
                <small>Longitud: ${datos.longitud} | Orden: ${datos.orden}er orden</small>
            </div>
            <div style="font-family: 'Courier New', monospace; color: #4ECDC4;">
                ${datos.secuencia}
            </div>
        `;
    }
    
    mostrarComparacionFrecuencias(datos) {
        if (!this.datosSecuencia) return;
        
        const originalFreqs = this.datosSecuencia.frecuencias;
        const simuladasFreqs = datos.frecuencias;
        
        const trace1 = {
            x: Object.keys(originalFreqs),
            y: Object.values(originalFreqs),
            type: 'bar',
            name: 'Original',
            marker: { color: '#4ECDC4' }
        };
        
        const trace2 = {
            x: Object.keys(simuladasFreqs),
            y: Object.values(simuladasFreqs),
            type: 'bar',
            name: 'Simulada',
            marker: { color: '#FF6B6B' }
        };
        
        const layout = {
            title: 'Comparación de Frecuencias',
            xaxis: { title: 'Nucleótido' },
            yaxis: { title: 'Frecuencia', range: [0, 0.5] },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 150,
            barmode: 'group',
            margin: { t: 40, b: 40, l: 50, r: 20 }
        };
        
        Plotly.newPlot('grafico-comparacion-markov', [trace1, trace2], layout);
    }
    
    async mostrarMatriz1erOrden() {
        const datos = await this.cargarMatricesTransicion();
        if (!datos) return;
        
        const matriz = datos.matriz_1er;
        
        const trace = {
            z: matriz.data,
            x: matriz.columnas,
            y: matriz.filas,
            type: 'heatmap',
            colorscale: 'Viridis',
            showscale: true
        };
        
        const layout = {
            title: 'Matriz de Transición - 1er Orden',
            xaxis: { title: 'Base siguiente' },
            yaxis: { title: 'Base actual' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 400
        };
        
        Plotly.newPlot('grafico-matriz-markov', [trace], layout);
    }
    
    async mostrarMatriz2doOrden() {
        const datos = await this.cargarMatricesTransicion();
        if (!datos) return;
        
        const matriz = datos.matriz_2do;
        
        // Tomar solo algunas filas para visualización
        const filasMostrar = matriz.filas.slice(0, 8);
        const datosMostrar = matriz.data.slice(0, 8);
        
        const trace = {
            z: datosMostrar,
            x: matriz.columnas,
            y: filasMostrar,
            type: 'heatmap',
            colorscale: 'Blues',
            showscale: true
        };
        
        const layout = {
            title: 'Matriz de Transición - 2do Orden (primeros 8 pares)',
            xaxis: { title: 'Base siguiente' },
            yaxis: { title: 'Par de bases anterior' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 400
        };
        
        Plotly.newPlot('grafico-matriz-markov', [trace], layout);
    }
    
    mostrarMatricesEvolucion(datos) {
        // Matriz Q
        const traceQ = {
            z: datos.matriz_Q,
            x: bases,
            y: bases,
            type: 'heatmap',
            colorscale: 'RdBu',
            zmid: 0,
            showscale: true
        };
        
        const layoutQ = {
            title: `Matriz Q - ${datos.modelo}`,
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 300
        };
        
        Plotly.newPlot('grafico-matriz-Q', [traceQ], layoutQ);
        
        // Matriz P(t)
        const traceP = {
            z: datos.matriz_P,
            x: bases,
            y: bases,
            type: 'heatmap',
            colorscale: 'Greens',
            showscale: true
        };
        
        const layoutP = {
            title: `Matriz P(t=${datos.tiempo}) - ${datos.modelo}`,
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 300
        };
        
        Plotly.newPlot('grafico-matriz-P', [traceP], layoutP);
    }
    
    mostrarMetricasEvolucion(datos) {
        const html = `
            <div class="col-md-3">
                <div class="text-center">
                    <h3>${(datos.p_distancia * 100).toFixed(2)}%</h3>
                    <p>p-distancia</p>
                </div>
            </div>
            <div class="col-md-3">
                <div class="text-center">
                    <h3>${datos.modelo}</h3>
                    <p>Modelo</p>
                </div>
            </div>
            <div class="col-md-3">
                <div class="text-center">
                    <h3>${datos.tiempo}</h3>
                    <p>Tiempo (t)</p>
                </div>
            </div>
            <div class="col-md-3">
                <div class="text-center">
                    <h3>${datos.kappa}</h3>
                    <p>Ratio κ</p>
                </div>
            </div>
            <div class="col-md-12 mt-3">
                <h5>Frecuencias después de evolución:</h5>
                <div class="row">
                    ${Object.entries(datos.frecuencias).map(([base, freq]) => `
                        <div class="col-3 text-center">
                            <div class="card bg-dark">
                                <div class="card-body p-2">
                                    <strong>${base}:</strong> ${(freq * 100).toFixed(2)}%
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        
        document.getElementById('metricas-evolucion').innerHTML = html;
    }
    
    mostrarComparacionModelos(datos) {
        const modelos = Object.keys(datos.resultados);
        const distancias = modelos.map(m => datos.resultados[m].p_distancia);
        
        const trace = {
            x: modelos,
            y: distancias,
            type: 'bar',
            marker: {
                color: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4']
            }
        };
        
        const layout = {
            title: `Comparación de Modelos (t=${datos.tiempo})`,
            xaxis: { title: 'Modelo' },
            yaxis: { title: 'p-distancia' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 300
        };
        
        Plotly.newPlot('grafico-matriz-Q', [trace], layout);
        
        // Mostrar mensaje
        const mejorModelo = modelos[distancias.indexOf(Math.min(...distancias))];
        alert(`El modelo más conservador es: ${mejorModelo}`);
    }
    
    mostrarCurvasFrecuencias(datos) {
        const traces = [];
        const colores = { 'A': '#FF6B6B', 'C': '#4ECDC4', 'G': '#45B7D1', 'U': '#96CEB4' };
        
        Object.entries(datos.datos).forEach(([modelo, info]) => {
            Object.entries(info.frecuencias).forEach(([base, valores]) => {
                traces.push({
                    x: info.tiempos,
                    y: valores,
                    type: 'scatter',
                    mode: 'lines',
                    name: `${modelo} - ${base}`,
                    line: { color: colores[base], width: 2 },
                    visible: modelo === 'JC69' ? true : 'legendonly'
                });
            });
        });
        
        const layout = {
            title: 'Evolución de Frecuencias por Base',
            xaxis: { title: 'Tiempo evolutivo (t)' },
            yaxis: { title: 'Frecuencia' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 400,
            showlegend: true
        };
        
        Plotly.newPlot('grafico-curvas-frecuencias', traces, layout);
    }
    
    mostrarCurvasDistancia(datos) {
        const traces = [];
        const colores = { 'JC69': '#FF6B6B', 'K80': '#4ECDC4', 'F81': '#45B7D1', 'HKY85': '#96CEB4' };
        
        Object.entries(datos.datos).forEach(([modelo, info]) => {
            traces.push({
                x: info.tiempos,
                y: info.distancias,
                type: 'scatter',
                mode: 'lines',
                name: modelo,
                line: { color: colores[modelo], width: 3 }
            });
        });
        
        const layout = {
            title: 'Curvas de Saturación Mutacional',
            xaxis: { title: 'Tiempo evolutivo (t)' },
            yaxis: { title: 'Distancia p' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 400,
            showlegend: true
        };
        
        Plotly.newPlot('grafico-curvas-distancia', traces, layout);
    }
    
    mostrarError(tipo, mensaje) {
        const contenedores = {
            'datos-secuencia': 'estadisticas-secuencia',
            'markov': 'secuencia-simulada',
            'evolucion': 'metricas-evolucion',
            'comparacion': 'grafico-matriz-Q',
            'curvas': 'grafico-curvas-frecuencias'
        };
        
        const contenedor = contenedores[tipo];
        if (contenedor) {
            const el = document.getElementById(contenedor);
            if (el) {
                el.innerHTML = `<div class="alert alert-danger">Error: ${mensaje}</div>`;
            }
        }
        
        console.error(`Error en ${tipo}:`, mensaje);
    }
}

// ==================== FUNCIONES GLOBALES ====================

const analizadorGenetico = new AnalizadorGenetico();
const bases = ['A', 'C', 'G', 'U'];

function inicializarControlesGeneticos() {
    console.log('Controles genéticos inicializados');
    
    // Configurar sliders
    document.querySelectorAll('input[type="range"]').forEach(slider => {
        const valueSpan = document.getElementById(slider.id + '-value');
        if (valueSpan) {
            slider.addEventListener('input', function() {
                valueSpan.textContent = this.value;
            });
        }
    });
}

async function cargarDatosSecuencia() {
    console.log('Cargando datos de secuencia...');
    await analizadorGenetico.cargarDatosSecuencia();
    await analizadorGenetico.cargarMatricesTransicion();
}

async function simularMarkov() {
    const orden = document.getElementById('orden-markov').value;
    const longitud = document.getElementById('longitud-markov').value;
    
    console.log(`Simulando Markov: orden ${orden}, longitud ${longitud}`);
    await analizadorGenetico.simularMarkov(orden, longitud);
}

async function simularEvolucion() {
    const modelo = document.getElementById('modelo-evolutivo').value;
    const tiempo = document.getElementById('tiempo-evolutivo').value;
    const mu = document.getElementById('tasa-mutacion').value;
    const kappa = document.getElementById('ratio-kappa').value;
    
    console.log(`Simulando evolución: ${modelo}, t=${tiempo}, μ=${mu}, κ=${kappa}`);
    await analizadorGenetico.simularEvolucion(modelo, tiempo, mu, kappa);
}

async function compararModelos() {
    console.log('Comparando todos los modelos...');
    await analizadorGenetico.compararTodosModelos();
}

async function generarCurvasEvolucion() {
    console.log('Generando curvas de evolución...');
    await analizadorGenetico.generarCurvasEvolucion();
}

// Exportar para uso global
window.analizadorGenetico = analizadorGenetico;
window.cargarDatosSecuencia = cargarDatosSecuencia;
window.simularMarkov = simularMarkov;
window.simularEvolucion = simularEvolucion;
window.compararModelos = compararModelos;
window.generarCurvasEvolucion = generarCurvasEvolucion;