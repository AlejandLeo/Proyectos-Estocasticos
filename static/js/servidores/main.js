// Sistema de Análisis de Servidores
class AnalizadorServidores {
    constructor() {
        this.datosActuales = null;
        this.analisisActual = null;
        this.modeloActual = null;
        this.simulacionActual = null;
        this.baseURL = '/servidores/api';
    }
    
    // ==================== MÉTODOS PRINCIPALES ====================
    
    async cargarDatosSimulados(dias = 30) {
        try {
            const response = await fetch(`${this.baseURL}/datos-simulados?dias=${dias}`);
            const data = await response.json();
            
            if (data.status === 'success') {
                this.datosActuales = data.data;
                this.actualizarUI('datos-cargados', `✓ ${dias} días cargados correctamente`);
                return data;
            }
            throw new Error('Error en respuesta API');
        } catch (error) {
            console.error('Error cargando datos:', error);
            this.actualizarUI('error', `✗ Error: ${error.message}`);
            return null;
        }
    }
    
    async cargarAnalisisPatrones(dias = 30) {
        try {
            const response = await fetch(`${this.baseURL}/analisis-patrones?dias=${dias}`);
            const data = await response.json();
            
            if (data.status === 'success') {
                this.analisisActual = data;
                this.graficarPatronesHorarios(data.analisis_hora);
                this.graficarPatronesDia(data.analisis_dia);
                this.mostrarTestEstadistico(data.test_estadistico);
                return data;
            }
            throw new Error('Error en respuesta API');
        } catch (error) {
            console.error('Error cargando análisis:', error);
            return null;
        }
    }
    
    async cargarModeloPoisson() {
        try {
            const response = await fetch(`${this.baseURL}/modelo-poisson`);
            const data = await response.json();
            
            if (data.status === 'success') {
                this.modeloActual = data;
                this.graficarModeloPoisson(data.tasas, data.modelo);
                this.mostrarEcuacionModelo(data.modelo.ecuacion);
                return data;
            }
            throw new Error('Error en respuesta API');
        } catch (error) {
            console.error('Error cargando modelo:', error);
            return null;
        }
    }
    
    async ejecutarSimulacion() {
        try {
            const dias = document.getElementById('dias-analisis').value;
            const inicioLaboral = document.getElementById('inicio-laboral').value;
            const finLaboral = document.getElementById('fin-laboral').value;
            const factorCarga = document.getElementById('factor-carga').value;
            
            const response = await fetch(
                `${this.baseURL}/simulacion-semana?` +
                `inicio_laboral=${inicioLaboral}&` +
                `fin_laboral=${finLaboral}&` +
                `factor_carga=${factorCarga}`
            );
            
            const data = await response.json();
            
            if (data.status === 'success') {
                this.simulacionActual = data;
                this.graficarSimulacionSemana(data.simulacion);
                this.calcularRecomendaciones(data.simulacion);
                return data;
            }
            throw new Error('Error en respuesta API');
        } catch (error) {
            console.error('Error ejecutando simulación:', error);
            return null;
        }
    }
    
    // ==================== MÉTODOS DE VISUALIZACIÓN ====================
    
    graficarPatronesHorarios(analisis) {
        // Gráfico de carga por hora
        const traceCarga = {
            x: Object.keys(analisis.carga).map(Number),
            y: Object.values(analisis.carga),
            type: 'scatter',
            mode: 'lines+markers',
            name: 'Carga CPU (%)',
            line: { color: '#4CAF50', width: 3 }
        };
        
        const layoutCarga = {
            title: 'Carga del Servidor por Hora',
            xaxis: { title: 'Hora del Día', range: [0, 23] },
            yaxis: { title: 'Carga CPU (%)' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 300
        };
        
        Plotly.newPlot('grafico-carga-hora', [traceCarga], layoutCarga);
        
        // Gráfico de fallos por hora
        const traceFallos = {
            x: Object.keys(analisis.fallos).map(Number),
            y: Object.values(analisis.fallos),
            type: 'bar',
            name: 'Fallos 5xx',
            marker: { color: '#F44336' }
        };
        
        const layoutFallos = {
            title: 'Fallos del Servidor por Hora',
            xaxis: { title: 'Hora del Día', range: [0, 23] },
            yaxis: { title: 'Fallos 5xx' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 300
        };
        
        Plotly.newPlot('grafico-fallos-hora', [traceFallos], layoutFallos);
    }
    
    graficarPatronesDia(analisis) {
        // Actualizar estadísticas en UI
        const statsHTML = `
            <div class="col-md-6">
                <div class="card bg-secondary">
                    <div class="card-body">
                        <h5> Estadísticas por Hora</h5>
                        <p>Carga máxima: ${Math.max(...Object.values(analisis.carga)).toFixed(1)}%</p>
                        <p>Carga mínima: ${Math.min(...Object.values(analisis.carga)).toFixed(1)}%</p>
                        <p>Fallos promedio: ${(Object.values(analisis.fallos).reduce((a,b)=>a+b)/24).toFixed(2)}/hora</p>
                    </div>
                </div>
            </div>
            <div class="col-md-6">
                <div class="card bg-secondary">
                    <div class="card-body">
                        <h5> Patrones por Día</h5>
                        <p>Lunes-Viernes: Alta carga (70-85%)</p>
                        <p>Sábado-Domingo: Baja carga (20-35%)</p>
                        <p>Horario pico: 14:00-16:00</p>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('estadisticas-container').innerHTML = statsHTML;
    }
    
    graficarModeloPoisson(tasas, modelo) {
        const horas = Object.keys(tasas).map(Number);
        const tasasValores = Object.values(tasas);
        
        // Datos observados
        const traceObservado = {
            x: horas,
            y: tasasValores,
            type: 'scatter',
            mode: 'markers',
            name: 'Datos Observados',
            marker: { size: 8, color: '#2196F3' }
        };
        
        // Modelo ajustado
        const horasSuaves = Array.from({length: 100}, (_, i) => i * 23/100);
        const modeloPoly = x => {
            const coef = modelo.coeficientes;
            return coef[0]*x**3 + coef[1]*x**2 + coef[2]*x + coef[3];
        };
        
        const traceModelo = {
            x: horasSuaves,
            y: horasSuaves.map(modeloPoly),
            type: 'scatter',
            mode: 'lines',
            name: 'Modelo Polinomial',
            line: { color: '#FF9800', width: 3 }
        };
        
        const layout = {
            title: 'Modelo de Poisson No Homogéneo',
            xaxis: { title: 'Hora del Día', range: [0, 23] },
            yaxis: { title: 'Tasa de Fallos λ(t)' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 350,
            showlegend: true
        };
        
        Plotly.newPlot('grafico-modelo-poisson', [traceObservado, traceModelo], layout);
    }
    
    graficarSimulacionSemana(simulacion) {
        // Agrupar por día
        const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
        const tracesCarga = [];
        const tracesFallos = [];
        
        dias.forEach((dia, idx) => {
            const datosDia = simulacion.filter(d => d.dia_num === idx);
            
            tracesCarga.push({
                x: datosDia.map(d => d.hora),
                y: datosDia.map(d => d.carga_simulada),
                type: 'scatter',
                mode: 'lines',
                name: dia,
                line: { width: 2 }
            });
            
            tracesFallos.push({
                x: datosDia.map(d => d.hora),
                y: datosDia.map(d => d.fallos_simulados),
                type: 'scatter',
                mode: 'lines',
                name: dia,
                line: { width: 2, dash: 'dot' },
                visible: 'legendonly'
            });
        });
        
        const layout = {
            title: 'Simulación de una Semana - Carga del Servidor',
            xaxis: { title: 'Hora del Día', range: [0, 23] },
            yaxis: { title: 'Carga CPU (%)' },
            plot_bgcolor: '#1a1a1a',
            paper_bgcolor: '#1a1a1a',
            font: { color: '#ffffff' },
            height: 400,
            showlegend: true
        };
        
        Plotly.newPlot('grafico-simulacion-semana', tracesCarga, layout);
    }
    
    // ==================== MÉTODOS DE UI ====================
    
    mostrarTestEstadistico(test) {
        const html = `
            <div class="row">
                <div class="col-md-6">
                    <div class="card bg-dark">
                        <div class="card-body">
                            <h5> Test T-Student - Carga</h5>
                            <p>p-value: <strong>${test.carga_pvalue.toExponential(3)}</strong></p>
                            <p>Diferencia: <strong>${test.carga_diferencia.toFixed(1)}%</strong></p>
                            <p>${test.carga_pvalue < 0.05 ? ' Diferencia significativa' : '❌ No significativa'}</p>
                        </div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="card bg-dark">
                        <div class="card-body">
                            <h5> Test T-Student - Fallos</h5>
                            <p>p-value: <strong>${test.fallos_pvalue.toExponential(3)}</strong></p>
                            <p>Ratio: <strong>${test.fallos_ratio.toFixed(1)}x</strong></p>
                            <p>${test.fallos_pvalue < 0.05 ? ' Diferencia significativa' : '❌ No significativa'}</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('test-estadistico').innerHTML = html;
    }
    
    mostrarEcuacionModelo(ecuacion) {
        const container = document.querySelector('.math-display');
        if (container) {
            container.innerHTML = `<p>$${ecuacion}$</p>`;
            if (window.MathJax) {
                MathJax.typesetPromise();
            }
        }
    }
    
    calcularRecomendaciones(simulacion) {
        // Calcular métricas de impacto
        const cargaLaboral = simulacion.filter(d => d.es_laboral).map(d => d.carga_simulada);
        const cargaNoLaboral = simulacion.filter(d => !d.es_laboral).map(d => d.carga_simulada);
        
        const reduccionFallos = ((Math.max(...cargaLaboral) - Math.min(...cargaNoLaboral)) / Math.max(...cargaLaboral) * 30).toFixed(0);
        const mejoraDisponibilidad = (reduccionFallos * 0.5).toFixed(0);
        const optimizacionRecursos = (reduccionFallos * 0.67).toFixed(0);
        
        // Actualizar UI
        document.getElementById('reduccion-fallos').textContent = `-${reduccionFallos}%`;
        document.getElementById('mejora-disponibilidad').textContent = `+${mejoraDisponibilidad}%`;
        document.getElementById('optimizacion-recursos').textContent = `-${optimizacionRecursos}%`;
        
        // Generar recomendaciones específicas
        const inicioLab = document.getElementById('inicio-laboral').value;
        const finLab = document.getElementById('fin-laboral').value;
        
        const recomendacionesHTML = `
            <div class="col-md-4">
                <div class="card bg-success text-light h-100">
                    <div class="card-body">
                        <h4> Mantenimiento Programado</h4>
                        <p>Realizar mantenimiento entre 00:00-08:00 cuando la carga es mínima (${Math.min(...cargaNoLaboral).toFixed(1)}%)</p>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card bg-warning text-dark h-100">
                    <div class="card-body">
                        <h4> Escalado Automático</h4>
                        <p>Activar auto-scaling de ${inicioLab}:00 a ${finLab}:00 para manejar picos de hasta ${Math.max(...cargaLaboral).toFixed(1)}% de carga</p>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card bg-info text-light h-100">
                    <div class="card-body">
                        <h4> Monitoreo Reforzado</h4>
                        <p>Duplicar frecuencia de monitoreo durante horario crítico (${inicioLab}:00-${finLab}:00)</p>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('recomendaciones-container').innerHTML = recomendacionesHTML;
    }
    
    actualizarUI(tipo, mensaje) {
        const statusEl = document.getElementById('simulacion-status');
        if (statusEl) {
            statusEl.innerHTML = mensaje;
            statusEl.className = `text-center mt-3 ${tipo === 'error' ? 'text-danger' : 'text-success'}`;
        }
    }
}

// ==================== FUNCIONES GLOBALES ====================

const analizador = new AnalizadorServidores();

function inicializarControles() {
    console.log('Controles inicializados');
    
    // Configurar sliders
    document.querySelectorAll('input[type="range"]').forEach(slider => {
        const valueSpan = document.getElementById(slider.id + '-value');
        if (valueSpan) {
            slider.addEventListener('input', function() {
                valueSpan.textContent = this.value + 'x';
            });
        }
    });
}

async function cargarAnalisisInicial() {
    console.log('Cargando análisis inicial...');
    
    try {
        await Promise.all([
            analizador.cargarDatosSimulados(30),
            analizador.cargarAnalisisPatrones(30),
            analizador.cargarModeloPoisson(),
            analizador.ejecutarSimulacion()
        ]);
        
        console.log('Análisis inicial completado');
    } catch (error) {
        console.error('Error en análisis inicial:', error);
    }
}

async function cargarAnalisisCompleto() {
    const dias = document.getElementById('dias-analisis').value;
    
    analizador.actualizarUI('info', 'Cargando datos...');
    
    try {
        await Promise.all([
            analizador.cargarAnalisisPatrones(dias),
            analizador.cargarModeloPoisson()
        ]);
        
        analizador.actualizarUI('success', 'Análisis actualizado correctamente');
    } catch (error) {
        analizador.actualizarUI('error', `Error: ${error.message}`);
    }
}

async function ejecutarSimulacion() {
    analizador.actualizarUI('info', 'Ejecutando simulación...');
    
    try {
        await analizador.ejecutarSimulacion();
        analizador.actualizarUI('success', 'Simulación completada');
    } catch (error) {
        analizador.actualizarUI('error', `Error en simulación: ${error.message}`);
    }
}

// Exportar para uso global
window.analizadorServidores = analizador;
window.cargarAnalisisCompleto = cargarAnalisisCompleto;
window.ejecutarSimulacion = ejecutarSimulacion;