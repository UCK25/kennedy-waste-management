import os
import sys
import json
import random
from flask import Flask, render_template, jsonify, request

if getattr(sys, 'frozen', False):
    base_path = sys._MEIPASS
else:
    base_path = os.path.abspath(os.path.dirname(__file__))

template_folder = os.path.join(base_path, 'templates')
static_folder = os.path.join(base_path, 'static')
app = Flask(__name__, template_folder=template_folder, static_folder=static_folder)
DATA_PATH = os.path.join(base_path, 'data', 'points.json')

def load_data():
    if not os.path.exists(DATA_PATH):
        return []
    with open(DATA_PATH, 'r', encoding='utf-8') as f:
        return json.load(f)

def save_data(data):
    with open(DATA_PATH, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/points')
def points():
    return jsonify(load_data())

@app.route('/api/update')
def update():
    """Simulate growth for all points. Informal points grow faster."""
    data = load_data()
    for p in data:
        growth = random.randint(3, 12)
        if p.get('type') == 'informal':
            growth += random.randint(4, 10)
        p['fill'] = min(100, p.get('fill', 0) + growth)

    save_data(data)
    return jsonify({"status": "updated", "points": data})

@app.route('/api/sensor', methods=['POST'])
def sensor():
    """Accepts JSON payload {"id": number, "fill": number} to update a point.
    Example: {"id":1, "fill":75}
    """
    incoming = request.get_json(force=True) or {}
    if 'id' not in incoming:
        return jsonify({"error": "missing id"}), 400

    data = load_data()
    updated = []
    for p in data:
        if p.get('id') == incoming.get('id'):
            p['fill'] = max(0, min(100, int(incoming.get('fill', p.get('fill', 0)))))
            updated.append(p)

    save_data(data)
    return jsonify({"status": "updated", "updated": updated})

@app.route('/api/collect', methods=['POST'])
def collect():
    """Collect waste from given point ids.

    Payload: {"ids": [1,2], "mode": "full"|"partial", "amount": 50}
    """
    payload = request.get_json(force=True) or {}
    ids = payload.get('ids', [])
    mode = payload.get('mode', 'full')
    amount = int(payload.get('amount', 50))

    data = load_data()
    collected = []
    for p in data:
        if p.get('id') in ids:
            if mode == 'full':
                p['fill'] = 0
            else:
                p['fill'] = max(0, p.get('fill', 0) - amount)
            collected.append(p)

    save_data(data)
    return jsonify({"status": "collected", "collected": collected})

@app.route('/api/reset')
def reset():
    initial_data = [
        {"id": 1, "name": "Corabastos Entrada", "lat": 4.648, "lng": -74.152, "fill": 30, "type": "container"},
        {"id": 2, "name": "Patio Bonito", "lat": 4.642, "lng": -74.148, "fill": 82, "type": "informal"},
        {"id": 3, "name": "Maria Paz", "lat": 4.644, "lng": -74.150, "fill": 55, "type": "container"},
        {"id": 4, "name": "San José", "lat": 4.646, "lng": -74.149, "fill": 20, "type": "container"},
        {"id": 5, "name": "Bulevar 5", "lat": 4.647, "lng": -74.151, "fill": 72, "type": "informal"},
        {"id": 6, "name": "Centro 1", "lat": 4.643, "lng": -74.147, "fill": 65, "type": "container"},
        {"id": 7, "name": "Parque Norte", "lat": 4.649, "lng": -74.153, "fill": 45, "type": "informal"},
        {"id": 8, "name": "Estación X", "lat": 4.645, "lng": -74.146, "fill": 88, "type": "container"}
    ]
    save_data(initial_data)
    return jsonify(initial_data)

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)