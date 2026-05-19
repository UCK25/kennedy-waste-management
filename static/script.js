var map = L.map('map').setView([4.645, -74.15], 14);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

let markers = [];
let globalData = [];
let currentRoute = [];

function getColor(fill){
    if(fill > 70) return 'red';
    if(fill > 30) return 'orange';
    return 'green';
}

function getStatus(fill){
    if(fill > 70) return ["Crítico", "bad"];
    if(fill > 30) return ["Medio", "mid"];
    return ["Normal", "ok"];
}

function renderMap(data){
    markers.forEach(m => map.removeLayer(m));
    markers = [];

    data.forEach((p, idx) => {
        let marker = L.circleMarker([p.lat, p.lng], {
            color: getColor(p.fill),
            radius: p.fill > 70 ? 10 : 6,
            weight:2,
            fillOpacity:0.9
        }).addTo(map);

        if(p.type === "informal"){
            marker.setStyle({ dashArray: "5,5" });
        }

        marker.bindPopup(`
            <b>${p.name}</b><br>
            Nivel: ${p.fill}%<br>
            Tipo: ${p.type}
        `);

        markers.push(marker);
        
        // keep markers static; visual emphasis is handled by CSS without animations
    });
}

function focusPoint(lat, lng){
    map.setView([lat, lng], 16, {animate:true});
    for(let m of markers){
        let ll = m.getLatLng();
        if(Math.abs(ll.lat - lat) < 0.00001 && Math.abs(ll.lng - lng) < 0.00001){
            m.openPopup();
            break;
        }
    }
}

function renderList(data){
    let html = '';

    data.forEach((p, idx) => {
        let color = getColor(p.fill);
        let [status, cls] = getStatus(p.fill);
        let typeClass = p.type === "informal" ? "informal-type" : "container-type";
        let criticalClass = p.fill > 70 ? 'critical' : '';

        html += `
        <div class="card ${typeClass} ${criticalClass}" onclick="focusPoint(${p.lat}, ${p.lng})" role="button" tabindex="0" data-id="${p.id}">
            <div class="card-left">
                <div class="name">${p.name}</div>
                <div class="meta">Tipo: ${p.type} · ${p.fill}%</div>
            </div>
            <div class="card-right">
                <span class="badge ${cls}">${status}</span>
                <div class="bar"><div class="bar-fill ${color}" style="width:${p.fill}%"></div></div>
            </div>
        </div>
        `;
    });

    document.getElementById('list').innerHTML = html;
}

function renderStats(data){
    if(data.length === 0){
        document.getElementById('stats').innerHTML = "Sin datos";
        return;
    }

    let total = data.length;
    let critical = data.filter(p => p.fill > 70).length;
    let avg = Math.round(data.reduce((a,b)=>a+b.fill,0)/total);

    document.getElementById('stats').innerHTML = `
        <div class="stat-item"><strong>${total}</strong><span>Total</span></div>
        <div class="stat-item"><strong>${critical}</strong><span>Críticos</span></div>
        <div class="stat-item"><strong>${avg}%</strong><span>Promedio</span></div>
    `;
}

function loadPoints(){
    fetch('/api/points')
    .then(res => res.json())
    .then(data => {
        globalData = data;
        renderMap(data);
        renderList(data);
        renderStats(data);

        // update last-updated
        const t = new Date().toLocaleTimeString();
        const el = document.getElementById('last-updated');
        if(el) el.textContent = 'Última actualización: ' + t;
    }).catch(err => {
        console.error('Failed to load points', err);
        document.getElementById('list').innerHTML = '<div class="error">Failed to load data</div>';
        document.getElementById('stats').innerHTML = '';
    });
}

function simulateGrowth(){
    fetch('/api/update')
    .then(() => loadPoints())
    .catch(err => console.error(err));
}

function generateRoute(){
    // prioritize informal and high-fill points
    const candidates = globalData.slice().sort((a,b)=>{
        const pa = (a.type==='informal'?100:0) + a.fill;
        const pb = (b.type==='informal'?100:0) + b.fill;
        return pb - pa;
    });

    // choose top points over 70 or top 5
    const route = candidates.filter(p=>p.fill>70).slice(0,10);
    if(route.length===0){
        // fallback: take top 3
        route.push(...candidates.slice(0,3));
    }

    currentRoute = route.map(p=>p.id);
    renderRoute(route);
    document.getElementById('exec-collect-btn').disabled = (route.length===0);
}

function renderRoute(route){
    const wrap = document.getElementById('route-list');
    if(!route || route.length===0){
        wrap.innerHTML = '<div class="route-item empty">No hay puntos en la ruta sugerida</div>';
        return;
    }

    wrap.innerHTML = route.map((p,i)=>{
        return `<div class="route-item ${i===0? 'active':''}" data-id="${p.id}"><div>${i+1}. ${p.name}</div><div class="percent">${p.fill}%</div></div>`;
    }).join('');
}

function executeCollection(){
    if(!currentRoute || currentRoute.length===0) return;
    // call backend collect with full mode
    fetch('/api/collect', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ids: currentRoute, mode:'full'})})
    .then(res=>res.json())
    .then(resp=>{
        // collection applied; UI will refresh to show new values
        currentRoute = [];
        renderRoute([]);
        document.getElementById('exec-collect-btn').disabled = true;
        loadPoints();
    });
}

function filterCritical(){
    let filtered = globalData.filter(p => p.fill > 70);
    renderMap(filtered);
    renderList(filtered);
    renderStats(filtered);
}

function showAll(){
    renderMap(globalData);
    renderList(globalData);
    renderStats(globalData);
}

function resetData(){
    fetch('/api/reset')
    .then(() => loadPoints())
    .catch(() => loadPoints());
}

setInterval(loadPoints, 5000);

loadPoints();