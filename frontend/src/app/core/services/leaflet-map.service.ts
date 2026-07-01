import { Injectable } from '@angular/core';
import * as L from 'leaflet';

// Fix Leaflet default icon paths broken by webpack
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
});

@Injectable({ providedIn: 'root' })
export class LeafletMapService {

  // ─── Custom marker icons by availability ───────────────────────────────────
  private getMarkerIcon(fillRate: number): L.DivIcon {
    let color: string;
    let label: string;
    if (fillRate >= 0.9) {
      color = '#ef4444'; label = '🔴';
    } else if (fillRate >= 0.6) {
      color = '#f97316'; label = '🟠';
    } else {
      color = '#22c55e'; label = '🟢';
    }

    return L.divIcon({
      className: '',
      html: `
        <div style="
          background: ${color};
          border: 3px solid #fff;
          border-radius: 50% 50% 50% 0;
          width: 36px; height: 36px;
          transform: rotate(-45deg);
          box-shadow: 0 2px 8px rgba(0,0,0,0.4);
          display:flex;align-items:center;justify-content:center;
        ">
          <span style="transform:rotate(45deg);font-size:14px;">${label}</span>
        </div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -38]
    });
  }

  // ─── Init a basic map ────────────────────────────────────────────────────────
  initMap(
    containerId: string,
    lat = 36.8065,
    lng = 10.1815,
    zoom = 12
  ): L.Map {
    const map = L.map(containerId, { zoomControl: true, scrollWheelZoom: true }).setView([lat, lng], zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);
    return map;
  }

  // ─── Add parking markers to a map ───────────────────────────────────────────
  addParkingMarkers(
    map: L.Map,
    parkings: any[],
    onBook: (parking: any) => void,
    onSubscription: (parking: any) => void
  ): L.Marker[] {
    const markers: L.Marker[] = [];

    parkings.forEach(parking => {
      const coords = parking.location?.coordinates;
      const lat = coords?.[1] ?? 36.8065;
      const lng = coords?.[0] ?? 10.1815;

      const total     = parking.totalSpots     || 1;
      const available = parking.availableSpots ?? total;
      const fillRate  = (total - available) / total;

      const marker = L.marker([lat, lng], { icon: this.getMarkerIcon(fillRate) });

      const availBadge = available === 0
        ? `<span style="color:#ef4444;font-weight:700;">Complet</span>`
        : `<span style="color:#22c55e;font-weight:700;">${available} / ${total} libres</span>`;

      const popup = L.popup({ maxWidth: 280 }).setContent(`
        <div style="font-family:'Outfit',sans-serif;padding:4px;">
          <h3 style="margin:0 0 6px;font-size:1rem;color:#6366f1;">${parking.name}</h3>
          <p style="margin:0 0 4px;font-size:0.82rem;color:#888;">
            📍 ${parking.address}, ${parking.city}
          </p>
          <p style="margin:0 0 10px;font-size:0.82rem;">🅿️ Places : ${availBadge}</p>
          <p style="margin:0 0 10px;font-size:0.85rem;">
            💰 <strong style="color:#a855f7;">${parking.pricePerHour} DT/h</strong>
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="book-${parking._id}"
              style="flex:1;padding:8px;background:linear-gradient(135deg,#6366f1,#a855f7);
                     color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:0.8rem;
                     ${available === 0 ? 'opacity:0.5;pointer-events:none;' : ''}">
              📅 Réserver
            </button>
            <button id="sub-${parking._id}"
              style="flex:1;padding:8px;background:rgba(99,102,241,0.15);
                     color:#a5b4fc;border:1px solid #6366f1;border-radius:8px;cursor:pointer;font-size:0.8rem;">
              🎫 Abonnements
            </button>
          </div>
        </div>
      `);

      marker.bindPopup(popup);

      marker.on('popupopen', () => {
        setTimeout(() => {
          const bookBtn = document.getElementById(`book-${parking._id}`);
          const subBtn  = document.getElementById(`sub-${parking._id}`);
          if (bookBtn && available > 0) bookBtn.addEventListener('click', () => { marker.closePopup(); onBook(parking); });
          if (subBtn)  subBtn.addEventListener('click',  () => { marker.closePopup(); onSubscription(parking); });
        }, 50);
      });

      marker.addTo(map);
      markers.push(marker);
    });

    if (markers.length > 0) {
      try {
        const group = L.featureGroup(markers);
        map.fitBounds(group.getBounds().pad(0.2));
      } catch { /* keep default view */ }
    }

    return markers;
  }

  // ─── Mini-map with draggable marker for parking address ─────────────────────
  initAddressMap(
    containerId: string,
    lat: number,
    lng: number,
    onDragEnd: (lat: number, lng: number) => void
  ): { map: L.Map; marker: L.Marker } {
    const map = this.initMap(containerId, lat, lng, 14);

    const icon = L.divIcon({
      className: '',
      html: `<div style="
        background:linear-gradient(135deg,#6366f1,#a855f7);
        border:3px solid #fff;border-radius:50% 50% 50% 0;
        width:32px;height:32px;transform:rotate(-45deg);
        box-shadow:0 2px 8px rgba(0,0,0,0.4);
        display:flex;align-items:center;justify-content:center;">
        <span style="transform:rotate(45deg);font-size:14px;">🅿️</span>
      </div>`,
      iconSize:  [32, 32],
      iconAnchor:[16, 32],
      popupAnchor:[0, -34]
    });

    const marker = L.marker([lat, lng], { draggable: true, icon }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onDragEnd(pos.lat, pos.lng);
    });

    return { map, marker };
  }

  // ─── Nominatim geocoding (address → coordinates) ────────────────────────────
  async geocodeAddress(address: string): Promise<{ lat: number; lng: number; displayName: string } | null> {
    try {
      const encoded = encodeURIComponent(address);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&limit=1`,
        { headers: { 'Accept-Language': 'fr' } }
      );
      const data = await res.json();
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          displayName: data[0].display_name
        };
      }
    } catch { /* silently fail */ }
    return null;
  }

  // ─── Nominatim autocomplete suggestions ─────────────────────────────────────
  async searchSuggestions(query: string): Promise<any[]> {
    if (!query || query.length < 3) return [];
    try {
      const encoded = encodeURIComponent(query);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&limit=5&addressdetails=1`,
        { headers: { 'Accept-Language': 'fr' } }
      );
      return await res.json();
    } catch { return []; }
  }

  // ─── Move marker programmatically ─────────────────────────────────────────
  moveMarker(marker: L.Marker, lat: number, lng: number, map: L.Map): void {
    marker.setLatLng([lat, lng]);
    map.setView([lat, lng], 15, { animate: true });
  }
}
