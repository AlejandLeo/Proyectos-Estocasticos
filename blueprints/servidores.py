from flask import Blueprint, render_template, jsonify, request
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
import scipy.stats as stats

servidores_bp = Blueprint('servidores', __name__, template_folder='../templates')

# ==================== RUTAS PRINCIPALES ====================

@servidores_bp.route('/')
def index():
    """Página principal del proyecto de servidores"""
    return render_template('proyectos/servidores.html')

# ==================== APIs DE DATOS ====================

@servidores_bp.route('/api/datos-simulados')
def get_datos_simulados():
    """Genera datos simulados de carga de servidores"""
    dias = int(request.args.get('dias', 30))
    datos = generar_datos_nasa_simulados(dias)
    
    return jsonify({
        'status': 'success',
        'data': datos.to_dict(orient='records'),
        'summary': {
            'total_registros': len(datos),
            'carga_promedio': datos['carga_cpu'].mean(),
            'fallos_promedio': datos['fallos_5xx'].mean(),
            'periodo': {
                'inicio': datos['timestamp'].min(),
                'fin': datos['timestamp'].max()
            }
        }
    })

@servidores_bp.route('/api/analisis-patrones')
def get_analisis_patrones():
    """Realiza análisis estadístico de patrones"""
    dias = int(request.args.get('dias', 30))
    df = generar_datos_nasa_simulados(dias)
    
    # Análisis por hora
    carga_por_hora = df.groupby('hora')['carga_cpu'].mean().to_dict()
    fallos_por_hora = df.groupby('hora')['fallos_5xx'].mean().to_dict()
    
    # Análisis por día de semana
    carga_por_dia = df.groupby('dia_semana')['carga_cpu'].mean().to_dict()
    fallos_por_dia = df.groupby('dia_semana')['fallos_5xx'].mean().to_dict()
    
    # Test estadístico
    laboral = df[df['es_horario_laboral'] == 1]
    no_laboral = df[df['es_horario_laboral'] == 0]
    
    t_test_carga = stats.ttest_ind(laboral['carga_cpu'], no_laboral['carga_cpu'])
    t_test_fallos = stats.ttest_ind(laboral['fallos_5xx'], no_laboral['fallos_5xx'])
    
    return jsonify({
        'status': 'success',
        'analisis_hora': {
            'carga': carga_por_hora,
            'fallos': fallos_por_hora
        },
        'analisis_dia': {
            'carga': carga_por_dia,
            'fallos': fallos_por_dia
        },
        'test_estadistico': {
            'carga_pvalue': t_test_carga.pvalue,
            'fallos_pvalue': t_test_fallos.pvalue,
            'carga_diferencia': laboral['carga_cpu'].mean() - no_laboral['carga_cpu'].mean(),
            'fallos_ratio': laboral['fallos_5xx'].mean() / no_laboral['fallos_5xx'].mean()
        }
    })

@servidores_bp.route('/api/modelo-poisson')
def get_modelo_poisson():
    """Genera modelo de Poisson no homogéneo"""
    horas = list(range(24))
    
    # Modelo de tasa corregido
    def modelo_tasa_corregido(hora):
        """Modelo corregido que evita valores sin sentido"""
        # Patrón diurno suavizado
        tasa_base = 0.5 + 2 * np.sin((hora - 9) * np.pi / 12)**2
        
        # Ajustar por horario laboral (9am-5pm)
        if 9 <= hora <= 17:
            tasa_base *= 4  # 4x más fallos en horario laboral
        
        return max(0.1, tasa_base)
    
    tasas = {hora: modelo_tasa_corregido(hora) for hora in horas}
    
    # Coeficientes del modelo polinomial
    coef = np.polyfit(horas, list(tasas.values()), 3)
    modelo = np.poly1d(coef)
    
    return jsonify({
        'status': 'success',
        'tasas': tasas,
        'modelo': {
            'coeficientes': coef.tolist(),
            'ecuacion': f"λ(t) = {coef[0]:.4f}t³ + {coef[1]:.4f}t² + {coef[2]:.4f}t + {coef[3]:.4f}"
        }
    })

@servidores_bp.route('/api/simulacion-semana')
def get_simulacion_semana():
    """Simula una semana completa del servidor"""
    dias_semana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
    
    # Obtener parámetros de la solicitud
    inicio_laboral = int(request.args.get('inicio_laboral', 9))
    fin_laboral = int(request.args.get('fin_laboral', 17))
    factor_carga = float(request.args.get('factor_carga', 1.0))
    
    resultados = []
    
    for dia_num, dia_nombre in enumerate(dias_semana):
        for hora in range(24):
            # Determinar si es horario laboral
            es_laboral = 1 if (inicio_laboral <= hora <= fin_laboral and dia_num < 5) else 0
            
            # Tasa de fallos basada en el modelo
            tasa_base = 0.5 + 2 * np.sin((hora - 9) * np.pi / 12)**2
            if es_laboral:
                tasa_base *= 4
            tasa = max(0.1, tasa_base)
            
            # Simular número de fallos (distribución de Poisson)
            fallos_simulados = np.random.poisson(tasa)
            
            # Simular carga
            if es_laboral:
                carga_simulada = np.random.normal(70 * factor_carga, 10)
            else:
                carga_simulada = np.random.normal(25 * factor_carga, 8)
            
            carga_simulada = max(0, min(100, carga_simulada))
            
            resultados.append({
                'dia': dia_nombre,
                'dia_num': dia_num,
                'hora': hora,
                'carga_simulada': carga_simulada,
                'fallos_simulados': fallos_simulados,
                'es_laboral': es_laboral,
                'tasa_fallos': tasa
            })
    
    return jsonify({
        'status': 'success',
        'simulacion': resultados,
        'parametros': {
            'inicio_laboral': inicio_laboral,
            'fin_laboral': fin_laboral,
            'factor_carga': factor_carga
        }
    })

# ==================== FUNCIONES AUXILIARES ====================

def generar_datos_nasa_simulados(dias=30):
    """Genera datos simulados basados en patrones de servidores NASA"""
    fechas = pd.date_range(end=datetime.now(), periods=dias*24, freq='H')
    datos = []
    
    for i, fecha in enumerate(fechas):
        hora = fecha.hour
        dia_semana = fecha.weekday()
        
        # Patrón de carga basado en horario laboral EST (9am-5pm)
        if 9 <= hora <= 17 and dia_semana < 5:
            carga = np.random.normal(75, 15)
            tasa_fallos = 0.08
        else:
            carga = np.random.normal(25, 8)
            tasa_fallos = 0.02
        
        carga = max(0, min(100, carga))
        requests = int(carga * 10 + np.random.normal(0, 50))
        requests = max(0, requests)
        fallos = np.random.poisson(requests * tasa_fallos)
        
        datos.append({
            'timestamp': fecha.isoformat(),
            'hora': hora,
            'dia_semana': dia_semana,
            'carga_cpu': float(carga),
            'requests': int(requests),
            'fallos_5xx': int(fallos),
            'es_horario_laboral': 1 if (9 <= hora <= 17 and dia_semana < 5) else 0
        })
    
    return pd.DataFrame(datos)