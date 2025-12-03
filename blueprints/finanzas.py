from flask import Blueprint, render_template, jsonify, request
import yfinance as yf
import numpy as np
from datetime import datetime,timedelta
import pandas as pd


finanzas_bp = Blueprint('finanzas', __name__, template_folder='../templates')

@finanzas_bp.route('/')
def index():
    """Página principal del proyecto de finanzas"""
    return render_template('proyectos/finanzas.html')

# CORREGIR: Quitar '/api' del inicio ya que el url_prefix ya incluye '/finanzas'
# @finanzas_bp.route('/api/stock-data/<ticker>')  # ¡CORRECTO! Esta ruta se combinará con el prefijo
# def get_stock_data(ticker):
#     """Obtiene datos históricos de una acción y calcula parámetros GBM"""
#     try:
#         stock = yf.Ticker(ticker)
#         hist = stock.history(period="1y")
        
#         if hist.empty:
#             return jsonify({'error': 'No se pudieron obtener datos para este ticker'}), 404
        
#         current_price = float(hist['Close'].iloc[-1])
#         prices = hist['Close'].values
#         log_returns = np.diff(np.log(prices))
        
#         trading_days = 252
#         dt = 1 / trading_days
        
#         mu_daily = np.mean(log_returns)
#         sigma_daily = np.std(log_returns)
#         mu_annual = mu_daily * trading_days
#         sigma_annual = sigma_daily * np.sqrt(trading_days)
        
#         historical_data = []
#         for idx, row in hist.iterrows():
#             historical_data.append({
#                 'date': idx.strftime('%Y-%m-%d'),
#                 'price': float(row['Close']),
#                 'volume': int(row['Volume'])
#             })
        
#         return jsonify({
#             'ticker': ticker,
#             'currentPrice': current_price,
#             'historicalData': historical_data,
#             'parameters': {
#                 'mu': float(mu_annual),
#                 'sigma': float(sigma_annual),
#                 'muDaily': float(mu_daily),
#                 'sigmaDaily': float(sigma_daily),
#                 'lastUpdate': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
#             }
#         })
    
#     except Exception as e:
#         return jsonify({'error': str(e)}), 500


@finanzas_bp.route('/test')
def test():
    """Ruta de prueba para verificar que el blueprint funciona"""
    return jsonify({
        "status": "success", 
        "message": "Blueprint finanzas está funcionando!",
        "yfinance_version": yf.__version__,
        "test_ticker": "AAPL"
    })

@finanzas_bp.route('/api/stock-data/<ticker>')
def get_stock_data(ticker):
    """Obtiene datos históricos de una acción y calcula parámetros GBM"""
    print(f"[API] GET /finanzas/api/stock-data/{ticker}")
    
    try:
        # SOLUCIÓN ALTERNATIVA si yfinance falla
        # Primero intentamos con yfinance
        try:
            stock = yf.Ticker(ticker)
            # Configurar headers para evitar bloqueos
            stock._session.headers['User-Agent'] = 'Mozilla/5.0'
            hist = stock.history(period="1y", interval="1d")
            
            if hist.empty or len(hist) < 10:
                print(f"[API] yfinance vacío para {ticker}, usando datos simulados")
                return generate_mock_data(ticker)
            
        except Exception as e:
            print(f"[API] Error yfinance: {str(e)}")
            return generate_mock_data(ticker)
        
        # Procesar datos obtenidos
        current_price = float(hist['Close'].iloc[-1])
        prices = hist['Close'].values
        log_returns = np.diff(np.log(prices))
        
        trading_days = 252
        mu_daily = np.mean(log_returns)
        sigma_daily = np.std(log_returns)
        mu_annual = mu_daily * trading_days
        sigma_annual = sigma_daily * np.sqrt(trading_days)
        
        historical_data = []
        for idx, row in hist.iterrows():
            historical_data.append({
                'date': idx.strftime('%Y-%m-%d'),
                'price': float(row['Close']),
                'volume': int(row['Volume']) if 'Volume' in hist.columns else 0
            })
        
        return jsonify({
            'ticker': ticker,
            'currentPrice': current_price,
            'historicalData': historical_data,
            'parameters': {
                'mu': float(mu_annual),
                'sigma': float(sigma_annual),
                'muDaily': float(mu_daily),
                'sigmaDaily': float(sigma_daily),
                'lastUpdate': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            },
            'source': 'yfinance'
        })
        
    except Exception as e:
        print(f"[API] Error general: {str(e)}")
        # Fallback a datos simulados
        return generate_mock_data(ticker)

def generate_mock_data(ticker):
    """Genera datos simulados cuando yfinance falla"""
    print(f"[API] Generando datos mock para {ticker}")
    
    # Parámetros por defecto para diferentes tickers
    ticker_params = {
        'AAPL': {'mu': 0.15, 'sigma': 0.25, 'price': 180},
        'MSFT': {'mu': 0.18, 'sigma': 0.22, 'price': 330},
        'GOOGL': {'mu': 0.12, 'sigma': 0.28, 'price': 2700},
        'TSLA': {'mu': 0.25, 'sigma': 0.45, 'price': 240},
        'AMZN': {'mu': 0.14, 'sigma': 0.30, 'price': 3500},
        'META': {'mu': 0.20, 'sigma': 0.35, 'price': 470},
        'NVDA': {'mu': 0.30, 'sigma': 0.40, 'price': 850},
        'BTC-USD': {'mu': 0.35, 'sigma': 0.65, 'price': 60000}
    }
    
    params = ticker_params.get(ticker, {'mu': 0.1, 'sigma': 0.2, 'price': 100})
    
    # Generar datos históricos ficticios
    historical_data = []
    current_date = datetime.now() - timedelta(days=365)
    price = params['price'] * 0.8  # Empezar más bajo
    dt = 1/252
    
    for i in range(252):  # 1 año de trading
        dW = np.random.normal(0, np.sqrt(dt))
        price = price * np.exp((params['mu'] - 0.5 * params['sigma']**2) * dt + 
                               params['sigma'] * dW)
        
        historical_data.append({
            'date': (current_date + timedelta(days=i)).strftime('%Y-%m-%d'),
            'price': float(price),
            'volume': int(np.random.uniform(1000000, 10000000))
        })
    
    return jsonify({
        'ticker': ticker,
        'currentPrice': params['price'],
        'historicalData': historical_data,
        'parameters': {
            'mu': float(params['mu']),
            'sigma': float(params['sigma']),
            'muDaily': float(params['mu'] / 252),
            'sigmaDaily': float(params['sigma'] / np.sqrt(252)),
            'lastUpdate': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        },
        'source': 'mock_data'
    })


@finanzas_bp.route('/api/simulate-gbm', methods=['POST'])  # ¡CORRECTO!
def simulate_gbm():
    """Realiza simulaciones Monte Carlo del Movimiento Browniano Geométrico"""
    try:
        data = request.json
        S0 = float(data['S0'])
        mu = float(data['mu'])
        sigma = float(data['sigma'])
        days = int(data['days'])
        n_simulations = int(data['nSimulations'])
        time_steps = int(data.get('timeSteps', days))
        
        T = days / 252.0
        dt = T / time_steps
        
        paths = []
        times = np.linspace(0, days, time_steps + 1)
        
        np.random.seed(42)
        
        for _ in range(n_simulations):
            path = [S0]
            price = S0
            
            for _ in range(time_steps):
                dW = np.random.normal(0, np.sqrt(dt))
                price = price * np.exp((mu - 0.5 * sigma**2) * dt + sigma * dW)
                path.append(float(price))
            
            paths.append(path)
        
        final_prices = [path[-1] for path in paths]
        mean_price = np.mean(final_prices)
        std_price = np.std(final_prices)
        
        percentiles = {
            'p5': float(np.percentile(final_prices, 5)),
            'p25': float(np.percentile(final_prices, 25)),
            'p50': float(np.percentile(final_prices, 50)),
            'p75': float(np.percentile(final_prices, 75)),
            'p95': float(np.percentile(final_prices, 95))
        }
        
        return jsonify({
            'times': times.tolist(),
            'paths': paths,
            'statistics': {
                'mean': float(mean_price),
                'std': float(std_price),
                'percentiles': percentiles
            }
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500