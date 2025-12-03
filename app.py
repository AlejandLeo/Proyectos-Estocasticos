from flask import Flask, render_template
import yfinance as yf
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
import json
import os

# Importar blueprints
from blueprints.finanzas import finanzas_bp
from blueprints.servidores import servidores_bp
from blueprints.geneticos import geneticos_bp

app = Flask(__name__)

# Configuración básica
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key')
app.config['TEMPLATES_AUTO_RELOAD'] = True

# Registrar blueprints
app.register_blueprint(finanzas_bp, url_prefix='/finanzas')
app.register_blueprint(servidores_bp, url_prefix='/servidores')
app.register_blueprint(geneticos_bp, url_prefix='/geneticos')

# Datos para la página principal
PROYECTOS = [
    {
        'titulo': 'Movimiento Browniano en Finanzas',
        'descripcion': 'Modelado y predicción de precios financieros usando Movimiento Browniano Geométrico y simulaciones Monte Carlo.',
        'icono': 'chart-line',
        'color': 'primary',
        'ruta': '/finanzas'
    },
    {
        'titulo': 'Análisis de Servidores',
        'descripcion': 'Monitoreo y análisis de rendimiento de servidores en tiempo real.',
        'icono': 'server',
        'color': 'success',
        'ruta': '/servidores'
    },
    {
        'titulo': 'Algoritmos Genéticos',
        'descripcion': 'Optimización de problemas complejos usando algoritmos genéticos y evolución artificial.',
        'icono': 'dna',
        'color': 'warning',
        'ruta': '/geneticos'
    }
]

@app.route('/')
def index():
    """Página principal con los tres proyectos"""
    return render_template('index.html', proyectos=PROYECTOS)

# En app.py, agregar esta ruta:
@app.route('/debug')
def debug():
    """Página de debug para ver rutas"""
    routes = []
    for rule in app.url_map.iter_rules():
        routes.append({
            'endpoint': rule.endpoint,
            'rule': str(rule),
            'methods': list(rule.methods)
        })
    return render_template('debug.html', routes=routes)
    
if __name__ == '__main__':
    app.run(debug=True, port=5000)