from flask import Blueprint, render_template

geneticos_bp = Blueprint('geneticos', __name__, template_folder='../templates')

@geneticos_bp.route('/')
def index():
    """Página principal del proyecto de genética"""
    return render_template('proyectos/geneticos.html')