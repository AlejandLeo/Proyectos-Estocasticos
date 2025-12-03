function generateBrownianMotion() {
    const timeSteps = parseInt(document.getElementById('time-steps').value);
    const volatility = parseFloat(document.getElementById('volatility').value);
    const drift = parseFloat(document.getElementById('drift').value);
    const numSimulations = parseInt(document.getElementById('simulations').value);
    
    const traces = [];
    const allFinalValues = [];
    
    const colors = ['#4CAF50', '#2196F3', '#FF9800', '#E91E63', '#9C27B0', '#00BCD4', '#8BC34A', '#FF5722'];
    
    for (let sim = 0; sim < numSimulations; sim++) {
        const path = [0];
        const time = Array.from({length: timeSteps}, (_, i) => i);
        
        for (let t = 1; t < timeSteps; t++) {
            const dW = Math.sqrt(1/timeSteps) * randn();
            const increment = drift * (1/timeSteps) + volatility * dW;
            path.push(path[t-1] + increment);
        }
        
        allFinalValues.push(path[path.length - 1]);
        
        traces.push({
            x: time,
            y: path,
            type: 'scatter',
            mode: 'lines',
            name: `Trayectoria ${sim + 1}`,
            line: {
                color: colors[sim % colors.length],
                width: 1.5
            }
        });
    }
    
    // Estadísticas
    const finalStd = standardDeviation(allFinalValues);
    const maxValue = Math.max(...allFinalValues);
    const minValue = Math.min(...allFinalValues);
    
    document.getElementById('final-std').textContent = finalStd.toFixed(4);
    document.getElementById('final-range').textContent = (maxValue - minValue).toFixed(4);
    document.getElementById('max-value').textContent = maxValue.toFixed(4);
    document.getElementById('min-value').textContent = minValue.toFixed(4);
    
    const layout = {
        title: {
            text: 'Movimiento Browniano - Simulación',
            font: { color: '#ffffff', size: 16 }
        },
        xaxis: {
            title: { text: 'Tiempo (pasos)', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
        },
        yaxis: {
            title: { text: 'W(t)', font: { color: '#cccccc' } },
            gridcolor: '#444',
            color: '#cccccc',
            showgrid: true
        },
        plot_bgcolor: '#2d2d2d',
        paper_bgcolor: '#2d2d2d',
        showlegend: true,
        legend: {
            orientation: 'h',
            y: -0.2,
            font: { color: '#cccccc' },
            bgcolor: 'rgba(0,0,0,0)'
        },
        height: 450,
        margin: { l: 60, r: 40, t: 60, b: 60 }
    };

    const config = {
        responsive: true,
        displayModeBar: true,
        displaylogo: false,
        modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d'],
        plotGlPixelRatio: 2
    };
    
    Plotly.react('brownian-chart', traces, layout, config);
}

function randn() {
    let u = 0, v = 0;
    while(u === 0) u = Math.random();
    while(v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function standardDeviation(values) {
    const avg = values.reduce((sum, val) => sum + val, 0) / values.length;
    const squareDiffs = values.map(value => Math.pow(value - avg, 2));
    const avgSquareDiff = squareDiffs.reduce((sum, val) => sum + val, 0) / squareDiffs.length;
    return Math.sqrt(avgSquareDiff);
}

function resetSimulation() {
    document.getElementById('time-steps').value = 100;
    document.getElementById('volatility').value = 1;
    document.getElementById('drift').value = 0;
    document.getElementById('simulations').value = 5;
    document.getElementById('volatility-value').textContent = '1.0';
    document.getElementById('drift-value').textContent = '0.0';
    generateBrownianMotion();
}