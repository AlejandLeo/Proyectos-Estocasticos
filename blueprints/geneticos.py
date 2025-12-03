from flask import Blueprint, render_template, jsonify, request
import numpy as np
import pandas as pd
import urllib.request
from io import StringIO
from collections import Counter, defaultdict
from scipy.linalg import expm
from Bio import SeqIO
import itertools
import json

geneticos_bp = Blueprint('geneticos', __name__, template_folder='../templates')

# ==================== DATOS GLOBALES ====================

# Cargar secuencia SARS-CoV-2 (una sola vez)
SARS_COV2_URL = "https://www.ncbi.nlm.nih.gov/sviewer/viewer.fcgi?id=1798174254&db=nuccore&report=fasta"
sars_seq = None
nuc_counts = None
trans_matrix_1st = None
trans_matrix_2nd = None
bases = ['A', 'C', 'G', 'U']
b2i = {b: i for i, b in enumerate(bases)}
i2b = {i: b for b, i in b2i.items()}

# def inicializar_datos_geneticos():
#     """Inicializa los datos genéticos al cargar el blueprint"""
#     global sars_seq, nuc_counts, trans_matrix_1st, trans_matrix_2nd
    
#     print("[GENÉTICA] Cargando secuencia SARS-CoV-2...")
    
#     try:
#         # Descargar secuencia
#         urllib.request.urlretrieve(SARS_COV2_URL, "temp_sars.fasta")
#         records = list(SeqIO.parse("temp_sars.fasta", "fasta"))
#         sars_seq = str(records[0].seq).upper().replace("T", "U")
        
#         # Validar bases
#         valid_bases = set('ACGU')
#         sars_seq = ''.join([b if b in valid_bases else 'U' for b in sars_seq])
        
#         # Calcular conteos
#         nuc_counts = Counter(sars_seq)
        
#         # Matriz de transición de 1er orden
#         transitions_1st = {b: Counter() for b in bases}
#         for i in range(len(sars_seq)-1):
#             current_base = sars_seq[i]
#             next_base = sars_seq[i+1]
#             if current_base in bases and next_base in bases:
#                 transitions_1st[current_base][next_base] += 1
        
#         trans_matrix_1st = pd.DataFrame(transitions_1st).fillna(0)
#         trans_matrix_1st = trans_matrix_1st.div(trans_matrix_1st.sum(axis=0), axis=1)
        
#         # Matriz de transición de 2do orden
#         pairs = [''.join(p) for p in itertools.product(bases, repeat=2)]
#         transitions_2nd = {pair: Counter() for pair in pairs}
#         for i in range(len(sars_seq)-2):
#             prev_pair = sars_seq[i:i+2]
#             next_base = sars_seq[i+2]
#             if all(b in bases for b in prev_pair + next_base):
#                 transitions_2nd[prev_pair][next_base] += 1
        
#         trans_matrix_2nd = pd.DataFrame(transitions_2nd).fillna(0)
#         trans_matrix_2nd = trans_matrix_2nd.div(trans_matrix_2nd.sum(axis=0), axis=1)
        
#         print(f"[GENÉTICA] Secuencia cargada: {len(sars_seq):,} bases")
#         return True
        
#     except Exception as e:
#         print(f"[GENÉTICA] Error cargando datos: {str(e)}")
#         # Datos de ejemplo si falla la descarga
#         sars_seq = "AUG" * 10000  # Secuencia de ejemplo
#         nuc_counts = Counter({'A': 2500, 'U': 2500, 'G': 2500, 'C': 2500})
#         return False

def inicializar_datos_geneticos():
    """Inicializa los datos genéticos al cargar el blueprint"""
    global sars_seq, nuc_counts, trans_matrix_1st, trans_matrix_2nd
    
    print("[GENÉTICA] Inicializando datos genéticos...")
    
    # Valores por defecto
    sars_seq = ""
    nuc_counts = None
    trans_matrix_1st = None
    trans_matrix_2nd = None
    
    try:
        # Descargar secuencia
        print("[GENÉTICA] Descargando secuencia SARS-CoV-2...")
        urllib.request.urlretrieve(SARS_COV2_URL, "temp_sars.fasta")
        
        print("[GENÉTICA] Parseando archivo FASTA...")
        records = list(SeqIO.parse("temp_sars.fasta", "fasta"))
        
        if not records:
            raise Exception("No se encontraron secuencias en el archivo")
        
        sars_seq = str(records[0].seq).upper().replace("T", "U")
        print(f"[GENÉTICA] Secuencia obtenida: {len(sars_seq)} caracteres")
        
        # Validar bases
        valid_bases = set('ACGU')
        sars_seq = ''.join([b if b in valid_bases else 'U' for b in sars_seq])
        
        # Calcular conteos
        nuc_counts = Counter(sars_seq)
        print(f"[GENÉTICA] Conteos: {dict(nuc_counts)}")
        
        # Matriz de transición de 1er orden
        print("[GENÉTICA] Calculando matriz de 1er orden...")
        transitions_1st = {b: Counter() for b in bases}
        
        for i in range(len(sars_seq)-1):
            current_base = sars_seq[i]
            next_base = sars_seq[i+1]
            if current_base in bases and next_base in bases:
                transitions_1st[current_base][next_base] += 1
        
        trans_matrix_1st = pd.DataFrame(transitions_1st).fillna(0)
        
        # Asegurar que todas las bases estén en las columnas
        for b in bases:
            if b not in trans_matrix_1st.columns:
                trans_matrix_1st[b] = 0
        
        trans_matrix_1st = trans_matrix_1st.div(trans_matrix_1st.sum(axis=0), axis=1)
        trans_matrix_1st = trans_matrix_1st.fillna(0.25)  # Fill NaN with uniform probability
        
        print(f"[GENÉTICA] Matriz 1er orden shape: {trans_matrix_1st.shape}")
        
        # Matriz de transición de 2do orden
        print("[GENÉTICA] Calculando matriz de 2do orden...")
        pairs = [''.join(p) for p in itertools.product(bases, repeat=2)]
        transitions_2nd = {pair: Counter() for pair in pairs}
        
        for i in range(len(sars_seq)-2):
            prev_pair = sars_seq[i:i+2]
            next_base = sars_seq[i+2]
            if all(b in bases for b in prev_pair + next_base):
                transitions_2nd[prev_pair][next_base] += 1
        
        trans_matrix_2nd = pd.DataFrame(transitions_2nd).fillna(0)
        
        # Asegurar que todos los pares estén en las columnas
        for p in pairs:
            if p not in trans_matrix_2nd.columns:
                trans_matrix_2nd[p] = 0
        
        trans_matrix_2nd = trans_matrix_2nd.div(trans_matrix_2nd.sum(axis=0), axis=1)
        trans_matrix_2nd = trans_matrix_2nd.fillna(0.25)  # Fill NaN with uniform probability
        
        print(f"[GENÉTICA] Matriz 2do orden shape: {trans_matrix_2nd.shape}")
        print("[GENÉTICA] ✓ Datos inicializados correctamente")
        
        return True
        
    except Exception as e:
        print(f"[GENÉTICA] ✗ Error inicializando datos: {str(e)}")
        print("[GENÉTICA] Usando datos de ejemplo...")
        
        # Datos de ejemplo robustos
        sars_seq = "AUGCAUGAUCGAUCGAUCGAU" * 1000  # Secuencia de ejemplo más larga
        nuc_counts = Counter({'A': 5000, 'U': 5000, 'G': 5000, 'C': 5000})
        
        # Matriz 1er orden de ejemplo (uniforme)
        data_1st = {}
        for b in bases:
            data_1st[b] = {other: 0.25 for other in bases}
        
        trans_matrix_1st = pd.DataFrame(data_1st)
        
        # Matriz 2do orden de ejemplo
        pairs = [''.join(p) for p in itertools.product(bases, repeat=2)]
        data_2nd = {}
        for p in pairs:
            data_2nd[p] = {b: 0.25 for b in bases}
        
        trans_matrix_2nd = pd.DataFrame(data_2nd)
        
        print("[GENÉTICA] ✓ Datos de ejemplo cargados")
        return False

# Inicializar al importar
inicializar_datos_geneticos()

# ==================== MODELOS EVOLUTIVOS ====================

def Q_JC69(mu=1.0):
    """Modelo Jukes-Cantor 1969"""
    Q = np.full((4, 4), mu/4)
    np.fill_diagonal(Q, -3 * mu/4)
    return Q

def Q_K80(mu=1.0, kappa=2.0):
    """Modelo Kimura 2-parámetros 1980"""
    transitions = {
        (b2i["A"], b2i["G"]), (b2i["G"], b2i["A"]),
        (b2i["C"], b2i["U"]), (b2i["U"], b2i["C"])
    }
    Q = np.zeros((4, 4))
    for i in range(4):
        for j in range(4):
            if i != j:
                if (i, j) in transitions:
                    Q[i, j] = kappa * mu / 4
                else:
                    Q[i, j] = mu / 4
        Q[i, i] = -np.sum(Q[i])
    return Q

def Q_F81(mu=1.0, pi=None):
    """Modelo Felsenstein 1981"""
    if pi is None:
        pi = [nuc_counts.get(b, 0)/sum(nuc_counts.values()) for b in bases]
    Q = np.zeros((4, 4))
    for i in range(4):
        for j in range(4):
            if i != j:
                Q[i, j] = mu * pi[j]
        Q[i, i] = -np.sum(Q[i])
    return Q

def Q_HKY85(mu=1.0, kappa=4.0, pi=None):
    """Modelo Hasegawa-Kishino-Yano 1985"""
    if pi is None:
        pi = [nuc_counts.get(b, 0)/sum(nuc_counts.values()) for b in bases]
    
    transitions = {
        (b2i["A"], b2i["G"]), (b2i["G"], b2i["A"]),
        (b2i["C"], b2i["U"]), (b2i["U"], b2i["C"])
    }
    
    Q = np.zeros((4, 4))
    for i in range(4):
        for j in range(4):
            if i != j:
                if (i, j) in transitions:
                    Q[i, j] = mu * kappa * pi[j]
                else:
                    Q[i, j] = mu * pi[j]
        Q[i, i] = -np.sum(Q[i])
    return Q

def P_from_Q(Q, t):
    """Matriz de probabilidad de transición a tiempo t"""
    return expm(Q * t)

def simulate_sequence(seq, P):
    """Simula una secuencia evolucionada"""
    new_seq = []
    for ch in seq:
        i = b2i[ch]
        new_ch = np.random.choice(bases, p=P[i])
        new_seq.append(new_ch)
    return "".join(new_seq)

def p_distance(seq1, seq2):
    """Distancia p (proporción de diferencias)"""
    return sum(a != b for a, b in zip(seq1, seq2)) / len(seq1)

# ==================== ENDPOINTS API ====================

@geneticos_bp.route('/')
def index():
    """Página principal del proyecto de genética"""
    return render_template('proyectos/geneticos.html')

@geneticos_bp.route('/api/datos-secuencia')
def get_datos_secuencia():
    """Obtiene información básica de la secuencia"""
    return jsonify({
        'status': 'success',
        'longitud': len(sars_seq),
        'conteos': dict(nuc_counts),
        'frecuencias': {b: nuc_counts.get(b, 0)/sum(nuc_counts.values()) for b in bases},
        'muestra_secuencia': sars_seq[:100] + "..." if len(sars_seq) > 100 else sars_seq
    })

@geneticos_bp.route('/api/matrices-transicion')
def get_matrices_transicion():
    """Obtiene matrices de transición de 1er y 2do orden"""
    return jsonify({
        'status': 'success',
        'matriz_1er': {
            'data': trans_matrix_1st.values.tolist(),
            'filas': bases,
            'columnas': bases
        },
        'matriz_2do': {
            'data': trans_matrix_2nd.values.tolist(),
            'filas': trans_matrix_2nd.index.tolist(),
            'columnas': bases
        }
    })

# @geneticos_bp.route('/api/simular-markov', methods=['POST'])
# def simular_markov():
#     """Simula secuencias usando cadenas de Markov"""
#     data = request.json
#     orden = data.get('orden', 1)
#     longitud = data.get('longitud', 1000)
    
#     try:
#         if orden == 1:
#             # Simulación de 1er orden
#             first_base = np.random.choice(bases, p=[trans_matrix_1st[b].mean() for b in bases])
#             sim_seq = [first_base]
            
#             for _ in range(longitud - 1):
#                 current_base = sim_seq[-1]
#                 probs = trans_matrix_1st[current_base].values
#                 next_base = np.random.choice(bases, p=probs)
#                 sim_seq.append(next_base)
            
#             sim_seq = ''.join(sim_seq)
            
#         else:  # Orden 2
#             pairs = [''.join(p) for p in itertools.product(bases, repeat=2)]
#             joint_probs = [trans_matrix_2nd[p].mean() for p in pairs]
#             joint_probs = np.array(joint_probs) / sum(joint_probs)
            
#             first_two = np.random.choice(pairs, p=joint_probs)
#             sim_seq = list(first_two)
            
#             for _ in range(longitud - 2):
#                 current_pair = ''.join(sim_seq[-2:])
#                 probs = trans_matrix_2nd[current_pair].values
#                 next_base = np.random.choice(bases, p=probs)
#                 sim_seq.append(next_base)
            
#             sim_seq = ''.join(sim_seq)
        
#         # Calcular estadísticas
#         counts = Counter(sim_seq)
#         freqs = {b: counts.get(b, 0)/longitud for b in bases}
        
#         return jsonify({
#             'status': 'success',
#             'secuencia': sim_seq[:200] + "..." if len(sim_seq) > 200 else sim_seq,
#             'longitud': longitud,
#             'orden': orden,
#             'conteos': dict(counts),
#             'frecuencias': freqs
#         })
        
#     except Exception as e:
#         return jsonify({'status': 'error', 'message': str(e)}), 500

# ==================== simular_markov 2 ====================

@geneticos_bp.route('/api/simular-markov', methods=['POST'])
def simular_markov():
    """Simula secuencias usando cadenas de Markov"""
    print("[API] POST /api/simular-markov")
    
    try:
        data = request.json
        orden = int(data.get('orden', 1))
        longitud = int(data.get('longitud', 1000))
        
        print(f"[API] Parámetros: orden={orden}, longitud={longitud}")
        
        # Validar que los datos estén inicializados
        if sars_seq is None:
            print("[API] Error: sars_seq no inicializada")
            return jsonify({'status': 'error', 'message': 'Secuencia no cargada'}), 500
        
        if trans_matrix_1st is None or trans_matrix_2nd is None:
            print("[API] Error: matrices de transición no inicializadas")
            return jsonify({'status': 'error', 'message': 'Matrices no inicializadas'}), 500
        
        # Validar longitud máxima
        if longitud > 10000:
            longitud = 10000
            print(f"[API] Advertencia: longitud reducida a {longitud}")
        
        # SIMULACIÓN DE 1ER ORDEN
        if orden == 1:
            print("[API] Simulación de 1er orden")
            
            # Crear distribución inicial basada en frecuencias reales
            frecuencias_iniciales = [nuc_counts.get(b, 0) / sum(nuc_counts.values()) for b in bases]
            
            # Verificar que las frecuencias sean válidas
            if any(f <= 0 for f in frecuencias_iniciales) or sum(frecuencias_iniciales) == 0:
                frecuencias_iniciales = [0.25, 0.25, 0.25, 0.25]  # Distribución uniforme como fallback
                print("[API] Usando distribución uniforme como fallback")
            
            first_base = np.random.choice(bases, p=frecuencias_iniciales)
            sim_seq = [first_base]
            
            for _ in range(longitud - 1):
                current_base = sim_seq[-1]
                try:
                    # Obtener probabilidades para la base actual
                    if current_base in trans_matrix_1st.columns:
                        probs = trans_matrix_1st[current_base].values
                        # Normalizar probabilidades (asegurar que sumen 1)
                        probs = probs / probs.sum() if probs.sum() > 0 else np.array([0.25, 0.25, 0.25, 0.25])
                    else:
                        probs = np.array([0.25, 0.25, 0.25, 0.25])
                    
                    # Asegurar que no haya NaN
                    probs = np.nan_to_num(probs, nan=0.25)
                    
                    next_base = np.random.choice(bases, p=probs)
                    sim_seq.append(next_base)
                except Exception as e:
                    print(f"[API] Error en simulación: {str(e)}")
                    # Fallback a selección aleatoria uniforme
                    next_base = np.random.choice(bases)
                    sim_seq.append(next_base)
            
            sim_seq = ''.join(sim_seq)
            
        # SIMULACIÓN DE 2DO ORDEN
        else:
            print("[API] Simulación de 2do orden")
            
            # Generar todos los pares posibles
            pairs = [''.join(p) for p in itertools.product(bases, repeat=2)]
            
            # Distribución inicial de pares (usando frecuencias empíricas si están disponibles)
            try:
                # Intentar usar frecuencias de pares reales
                pair_counts = {}
                for i in range(len(sars_seq) - 1):
                    pair = sars_seq[i:i+2]
                    if all(b in bases for b in pair):
                        pair_counts[pair] = pair_counts.get(pair, 0) + 1
                
                # Calcular probabilidades
                total_pairs = sum(pair_counts.values())
                if total_pairs > 0:
                    pair_probs = [pair_counts.get(p, 1) / total_pairs for p in pairs]
                else:
                    pair_probs = [1/len(pairs)] * len(pairs)
                
                # Normalizar
                pair_probs = np.array(pair_probs)
                pair_probs = pair_probs / pair_probs.sum()
                
            except Exception as e:
                print(f"[API] Error calculando frecuencias de pares: {str(e)}")
                # Distribución uniforme como fallback
                pair_probs = np.array([1/len(pairs)] * len(pairs))
            
            # Seleccionar primer par
            first_pair = np.random.choice(pairs, p=pair_probs)
            sim_seq = list(first_pair)
            
            # Generar el resto de la secuencia
            for _ in range(longitud - 2):
                current_pair = ''.join(sim_seq[-2:])
                try:
                    if current_pair in trans_matrix_2nd.columns:
                        probs = trans_matrix_2nd[current_pair].values
                        probs = probs / probs.sum() if probs.sum() > 0 else np.array([0.25, 0.25, 0.25, 0.25])
                        probs = np.nan_to_num(probs, nan=0.25)
                    else:
                        probs = np.array([0.25, 0.25, 0.25, 0.25])
                    
                    next_base = np.random.choice(bases, p=probs)
                    sim_seq.append(next_base)
                except Exception as e:
                    print(f"[API] Error en simulación 2do orden: {str(e)}")
                    next_base = np.random.choice(bases)
                    sim_seq.append(next_base)
            
            sim_seq = ''.join(sim_seq)
        
        # Calcular estadísticas
        counts = Counter(sim_seq)
        freqs = {b: counts.get(b, 0) / longitud for b in bases}
        
        # Preparar respuesta
        response_data = {
            'status': 'success',
            'secuencia': sim_seq[:200] + "..." if len(sim_seq) > 200 else sim_seq,
            'longitud': longitud,
            'orden': orden,
            'conteos': dict(counts),
            'frecuencias': freqs,
            'longitud_completa': len(sim_seq)
        }
        
        print(f"[API] Simulación completada: {longitud} bases, orden {orden}")
        return jsonify(response_data)
        
    except Exception as e:
        print(f"[API] Error en simular_markov: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({
            'status': 'error', 
            'message': f'Error interno: {str(e)}',
            'traceback': traceback.format_exc()
        }), 500

# ==================== FUNCIÓN PARA DEBUG ====================

@geneticos_bp.route('/api/debug-estado')
def debug_estado():
    """Endpoint para debug del estado del sistema"""
    estado = {
        'sars_seq_loaded': sars_seq is not None,
        'sars_seq_length': len(sars_seq) if sars_seq else 0,
        'nuc_counts': dict(nuc_counts) if nuc_counts else None,
        'trans_matrix_1st_loaded': trans_matrix_1st is not None,
        'trans_matrix_2nd_loaded': trans_matrix_2nd is not None,
        'bases': bases,
        'sample_sequence': sars_seq[:100] + "..." if sars_seq and len(sars_seq) > 100 else sars_seq
    }
    
    if trans_matrix_1st is not None:
        estado['trans_matrix_1st_shape'] = trans_matrix_1st.shape
        estado['trans_matrix_1st_sample'] = trans_matrix_1st.head().to_dict()
    
    if trans_matrix_2nd is not None:
        estado['trans_matrix_2nd_shape'] = trans_matrix_2nd.shape
    
    return jsonify(estado)

@geneticos_bp.route('/api/modelos-evolutivos', methods=['POST'])
def get_modelos_evolutivos():
    """Simula evolución usando diferentes modelos"""
    data = request.json
    modelo = data.get('modelo', 'JC69')
    tiempo = float(data.get('tiempo', 0.1))
    mu = float(data.get('mu', 1.0))
    kappa = float(data.get('kappa', 2.0))
    
    try:
        # Frecuencias de equilibrio (usamos las empíricas)
        pi = [nuc_counts.get(b, 0)/sum(nuc_counts.values()) for b in bases]
        
        # Seleccionar modelo
        if modelo == 'JC69':
            Q = Q_JC69(mu)
        elif modelo == 'K80':
            Q = Q_K80(mu, kappa)
        elif modelo == 'F81':
            Q = Q_F81(mu, pi)
        elif modelo == 'HKY85':
            Q = Q_HKY85(mu, kappa, pi)
        else:
            return jsonify({'status': 'error', 'message': 'Modelo no válido'}), 400
        
        # Calcular matriz de transición
        P = P_from_Q(Q, tiempo)
        
        # Simular secuencia evolucionada
        sim_seq = simulate_sequence(sars_seq[:1000], P)  # Solo primeros 1000 para rendimiento
        
        # Calcular estadísticas
        p_dist = p_distance(sars_seq[:1000], sim_seq)
        counts = Counter(sim_seq)
        freqs = {b: counts.get(b, 0)/len(sim_seq) for b in bases}
        
        return jsonify({
            'status': 'success',
            'modelo': modelo,
            'tiempo': tiempo,
            'mu': mu,
            'kappa': kappa,
            'matriz_Q': Q.tolist(),
            'matriz_P': P.tolist(),
            'p_distancia': p_dist,
            'conteos': dict(counts),
            'frecuencias': freqs,
            'secuencia_evolucionada': sim_seq[:100] + "..." if len(sim_seq) > 100 else sim_seq
        })
        
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@geneticos_bp.route('/api/curvas-evolucion')
def get_curvas_evolucion():
    """Genera curvas de evolución para animación"""
    tiempos = np.linspace(0, 2, 50).tolist()
    modelos = ['JC69', 'K80', 'F81', 'HKY85']
    
    pi = [nuc_counts.get(b, 0)/sum(nuc_counts.values()) for b in bases]
    
    resultados = {}
    
    for modelo in modelos:
        if modelo == 'JC69':
            Q = Q_JC69(1.0)
        elif modelo == 'K80':
            Q = Q_K80(1.0, 2.0)
        elif modelo == 'F81':
            Q = Q_F81(1.0, pi)
        elif modelo == 'HKY85':
            Q = Q_HKY85(1.0, 4.0, pi)
        
        resultados[modelo] = {
            'tiempos': tiempos,
            'frecuencias': {b: [] for b in bases},
            'distancias': []
        }
        
        for t in tiempos:
            P = P_from_Q(Q, t)
            sim_seq = simulate_sequence(sars_seq[:500], P)  # Muestra más pequeña para rendimiento
            counts = Counter(sim_seq)
            
            for b in bases:
                freq = counts.get(b, 0) / len(sim_seq)
                resultados[modelo]['frecuencias'][b].append(freq)
            
            dist = p_distance(sars_seq[:500], sim_seq)
            resultados[modelo]['distancias'].append(dist)
    
    return jsonify({
        'status': 'success',
        'datos': resultados,
        'bases': bases
    })

@geneticos_bp.route('/api/comparar-modelos')
def comparar_modelos():
    """Compara todos los modelos con parámetros por defecto"""
    tiempo = 0.1
    pi = [nuc_counts.get(b, 0)/sum(nuc_counts.values()) for b in bases]
    
    modelos = {
        'JC69': Q_JC69(1.0),
        'K80': Q_K80(1.0, 2.0),
        'F81': Q_F81(1.0, pi),
        'HKY85': Q_HKY85(1.0, 4.0, pi)
    }
    
    resultados = {}
    
    for nombre, Q in modelos.items():
        P = P_from_Q(Q, tiempo)
        sim_seq = simulate_sequence(sars_seq[:1000], P)
        
        counts = Counter(sim_seq)
        freqs = {b: counts.get(b, 0)/len(sim_seq) for b in bases}
        p_dist = p_distance(sars_seq[:1000], sim_seq)
        
        resultados[nombre] = {
            'matriz_Q': Q.tolist(),
            'matriz_P': P.tolist(),
            'frecuencias': freqs,
            'p_distancia': p_dist,
            'conteos': dict(counts)
        }
    
    return jsonify({
        'status': 'success',
        'tiempo': tiempo,
        'resultados': resultados
    })