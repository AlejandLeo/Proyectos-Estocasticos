from flask import Blueprint, render_template

servidores_bp = Blueprint('servidores', __name__, template_folder='../templates')

@servidores_bp.route('/')
def index():
    """Página principal del proyecto de servidores"""
    return render_template('proyectos/servidores.html')