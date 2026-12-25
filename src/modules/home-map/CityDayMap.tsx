// The city page's own small map: one pin per venue, nothing else. The home map is untouched.
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "@maplibre/maplibre-gl-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGeolocation } from "@/hooks/useGeolocation";
import { focusRing } from "@/modules/home-map/cards/controls";
import { MapLocateButton } from "@/modules/home-map/cards/LocateControl";
import {
  TILE_URL,
  TILE_REF_URL,
  TILE_MAX_NATIVE_ZOOM,
  ATTR,
} from "./basemapTiles";
import {
  vectorStyleUrl,
  vectorTransformRequest,
  hasWebgl2,
  VECTOR_ATTR,
} from "./vectorBasemap";

export interface Pin {
  key: string;
  venue: string;
  lat: number;
  lng: number;
  off: boolean;
}

interface Props {
  centre: [number, number];
  pins: Pin[];
  /** Changes when the map must re-fit to the pins (every day change). */
  fitKey: string;
  selected: string | null;
  onSelect: (key: string | null) => void;
}

type Box = { x: number; y: number; w: number; h: number };
const hit = (a: Box, b: Box) =>
  a.x < b.x + b.w + 3 &&
  b.x < a.x + a.w + 3 &&
  a.y < b.y + b.h + 3 &&
  b.y < a.y + a.h + 3;

/** Names never sit on top of each other: each tries right, left, above, below;
 *  with no free place it waits until the map is zoomed in. */
function placeNames(
  map: L.Map,
  pins: Pin[],
  markers: Map<string, L.Marker>,
  selected: string | null,
) {
  const size = map.getSize();
  const items = pins.flatMap((p) => {
    const lbl = markers
      .get(p.key)
      ?.getElement()
      ?.querySelector<HTMLElement>(".cdm-lbl");
    if (!lbl) return [];
    lbl.hidden = false;
    return [
      {
        key: p.key,
        lbl,
        pt: map.latLngToContainerPoint([p.lat, p.lng]),
        w: lbl.offsetWidth,
        h: lbl.offsetHeight || 22,
      },
    ];
  });
  items.sort(
    (a, b) =>
      Number(b.key === selected) - Number(a.key === selected) || b.w - a.w,
  );
  // The first box is the button stack; no name may sit under it.
  const taken: Box[] = [{ x: size.x - 60, y: size.y - 180, w: 60, h: 180 }];
  for (const it of items) {
    const { w, h, pt } = it;
    const g = 13;
    const e = 8;
    const offsets = [
      [g, -h / 2],
      [-g - w, -h / 2],
      [-w / 2, -g - h],
      [-w / 2, g],
      [e, -e - h],
      [e, e],
      [-e - w, -e - h],
      [-e - w, e],
      [-10, -g - h],
      [-10, g],
      [10 - w, -g - h],
      [10 - w, g],
    ];
    const free = offsets.find(([dx, dy]) => {
      const r = { x: pt.x + dx, y: pt.y + dy, w, h };
      if (r.x < 4 || r.x + w > size.x - 4 || r.y < 4 || r.y + h > size.y - 4)
        return false;
      if (taken.some((t) => hit(r, t))) return false;
      return !items.some(
        (o) =>
          o !== it && hit(r, { x: o.pt.x - 9, y: o.pt.y - 9, w: 18, h: 18 }),
      );
    });
    if (!free) {
      it.lbl.hidden = true;
      continue;
    }
    taken.push({ x: pt.x + free[0], y: pt.y + free[1], w, h });
    it.lbl.style.left = `${22 + free[0]}px`;
    it.lbl.style.top = `${22 + free[1]}px`;
  }
}

/** Room on the right for the button stack. */
const fit = (map: L.Map, points: L.LatLng[]) =>
  map.fitBounds(L.latLngBounds(points), {
    paddingTopLeft: [40, 40],
    paddingBottomRight: [70, 40],
    maxZoom: 14,
  });

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function CityDayMap({
  centre,
  pins,
  fitKey,
  selected,
  onSelect,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const dot = useRef<L.CircleMarker | null>(null);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);
  const geo = useGeolocation();

  // The map is made once per city.
  useEffect(() => {
    if (!host.current) return;
    const m = L.map(host.current, {
      center: centre,
      zoom: 11,
      zoomControl: false,
      zoomSnap: 0.25,
    });
    const style = vectorStyleUrl();
    if (style && hasWebgl2()) {
      setWorkerUrl(maplibreWorkerUrl);
      L.maplibreGL({
        style,
        transformRequest: vectorTransformRequest(),
        attributionControl: { customAttribution: VECTOR_ATTR },
      }).addTo(m);
      m.attributionControl.addAttribution(VECTOR_ATTR);
    } else {
      L.tileLayer(TILE_URL, {
        attribution: ATTR,
        maxNativeZoom: TILE_MAX_NATIVE_ZOOM,
      }).addTo(m);
      L.tileLayer(TILE_REF_URL, { maxNativeZoom: TILE_MAX_NATIVE_ZOOM }).addTo(
        m,
      );
    }
    m.attributionControl.setPrefix(false);
    m.attributionControl.setPosition("bottomleft");
    m.on("click", () => select.current(null));
    const own = markers.current;
    setMap(m);
    return () => {
      own.clear();
      dot.current = null;
      m.remove();
    };
  }, [centre]);

  // Rebuilt only when a pin changes, so a tap or a clock tick keeps keyboard focus.
  const sig = JSON.stringify(
    pins.map((p) => [p.key, p.venue, p.lat, p.lng, p.off]),
  );
  const pinsRef = useRef(pins);
  useEffect(() => {
    pinsRef.current = pins;
  }, [pins]);
  useEffect(() => {
    if (!map) return;
    markers.current.forEach((mk) => mk.remove());
    markers.current.clear();
    for (const p of pinsRef.current) {
      const mk = L.marker([p.lat, p.lng], {
        title: p.venue,
        alt: p.venue,
        icon: L.divIcon({
          className: cn("cdm-pin", p.off && "cdm-off"),
          iconSize: [44, 44],
          html: `<span class="cdm-dot"></span><span class="cdm-lbl">${escapeHtml(p.venue)}</span>`,
        }),
      })
        .on("click", () => select.current(p.key))
        .addTo(map);
      markers.current.set(p.key, mk);
    }
  }, [map, sig]);

  useEffect(() => {
    if (!map) return;
    markers.current.forEach((mk, key) => {
      mk.getElement()?.classList.toggle("cdm-on", key === selected);
      mk.setZIndexOffset(key === selected ? 1000 : 0);
    });
    const place = () =>
      placeNames(map, pinsRef.current, markers.current, selected);
    // Names are placed once the map has a view; fitting moves it and places them again.
    map.whenReady(place);
    map.on("zoomend moveend", place);
    return () => {
      map.off("zoomend moveend", place);
    };
  }, [map, sig, selected]);

  // Re-fit on every day change, also after zoom, drag or Near me.
  useEffect(() => {
    const now = pinsRef.current;
    if (!map || !now.length) return;
    fit(
      map,
      now.map((p) => L.latLng(p.lat, p.lng)),
    );
  }, [map, fitKey]);

  // The blue dot. It never takes the pins off screen: a near visitor gets a view that
  // holds the pins and the dot, a far visitor keeps the city view.
  useEffect(() => {
    if (!map) return;
    dot.current?.remove();
    dot.current = null;
    if (geo.status !== "granted" || !geo.coords) return;
    const at = L.latLng(geo.coords.lat, geo.coords.lng);
    dot.current = L.circleMarker(at, {
      radius: 8,
      color: "#fff",
      weight: 2,
      fillColor: "#3B82F6",
      fillOpacity: 1,
    }).addTo(map);
    if (at.distanceTo(L.latLng(centre)) >= 30000) return;
    const now = pinsRef.current;
    if (!now.length) map.panTo(at);
    else fit(map, [...now.map((p) => L.latLng(p.lat, p.lng)), at]);
  }, [map, geo.status, geo.coords, centre]);

  const ctrl = cn("cdm-ctrl", focusRing);
  return (
    <>
      <div ref={host} className="absolute inset-0 bg-[#47474a]" />
      <div className="absolute bottom-[24px] right-[8px] z-[1000] grid gap-[6px]">
        <button
          type="button"
          aria-label="Zoom in"
          className={ctrl}
          onClick={() => map?.zoomIn(1)}
        >
          <Plus className="h-[20px] w-[20px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          className={ctrl}
          onClick={() => map?.zoomOut(1)}
        >
          <Minus className="h-[20px] w-[20px]" aria-hidden="true" />
        </button>
        <MapLocateButton
          geo={geo}
          baseClassName={ctrl}
          iconClassName="h-[20px] w-[20px]"
        />
      </div>
    </>
  );
}
