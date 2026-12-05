import BlurRevealText, { RevealDetails } from './BlurRevealText';
import { useEffect, useMemo, useRef, useState } from 'react';
import Map from 'ol/Map';
import View from 'ol/View';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import LineString from 'ol/geom/LineString';
import { greatCircleArc } from 'ol/geom/flat/geodesic';
import VectorLayer from 'ol/layer/Vector';
import VectorImageLayer from 'ol/layer/VectorImage';
import VectorSource from 'ol/source/Vector';
import Cluster from 'ol/source/Cluster';
import ScaleLine from 'ol/control/ScaleLine';
import Attribution from 'ol/control/Attribution';
import { createNaturalEarthSource, naturalEarthStyle, naturalEarthLabelStyle } from '../natural-earth-basemap';
import { geographyMapConfig, nationalView } from '../geography-map-config';
import { defaults as interactions } from 'ol/interaction';
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj';
import { getDistance } from 'ol/sphere';
import { Circle, RegularShape, Fill, Stroke, Style, Text } from 'ol/style';
import { useLocale, translate } from '../i18n';
import { ChapterNotice } from '../motion';
import { EMPTY_RECORD_NOTICE_MS } from '../map-timing';
import { groupReferences, referenceCollection, geographicEvents, geographicReferences, defaultGeographicEvent, associationLabel, unlocatedStories } from '../geography';
import GeographicEvidence from './GeographicEvidence';
import GeographyComparison from './GeographyComparison';
import { assetUrl } from '../asset-url';
import '../styles/geography.css';

const paperTexture = assetUrl('/data/atlas/myth-paper.webp');
const worldExtent = [-Infinity, -20037508.342789244, Infinity, 20037508.342789244];
const coordinates = value => value.map(number => number.toFixed(3)).join(', ');

export default function GeographyMap({ catalog, chapterId, currentEventId, currentReferenceId, onReferenceChange, locateRequest, fromSearch, onReturnToSearch, visible, transitioning, snapshot, onSnapshot, onEventChange, onOpen, readingActions }) {
  const { t, locale } = useLocale();
  const target = useRef(null), map = useRef(null), source = useRef(null), measurement = useRef(null);
  if (!source.current) source.current = new VectorSource();
  if (!measurement.current) measurement.current = new VectorSource();
  const originEventId = defaultGeographicEvent(catalog, chapterId, currentEventId);
  const restore = snapshot.originEventId === originEventId && geographicEvents(catalog).some(event => event.id === snapshot.eventId);
  const [eventId, setEventId] = useState(restore ? snapshot.eventId : originEventId);
  const events = useMemo(() => geographicEvents(catalog), [catalog]);
  const references = useMemo(() => geographicReferences(catalog), [catalog]);
  const [query, setQuery] = useState(restore ? snapshot.query || '' : '');
  const selectedId = currentReferenceId;
  const setSelectedId = onReferenceChange;
  const [clusterIds, setClusterIds] = useState([]);
  const [position, setPosition] = useState(geographyMapConfig.initialCenter);
  const [measuring, setMeasuring] = useState(false), measureMode = useRef(false), measurePoints = useRef([]);
  const [distance, setDistance] = useState(null), [layerStates, setLayerStates] = useState({ ter: 'loading', cta: 'loading' }), [emptyNotice, setEmptyNotice] = useState(false);
  const tilesReady = Object.values(layerStates).every(value => value === 'ready');
  const loadError = Object.values(layerStates).includes('error');
  const applyNational = instance => {
    const view = nationalView(instance.getSize());
    instance.getView().setCenter(view.center); instance.getView().setResolution(view.resolution);
  };
  const viewMode = useRef(restore ? snapshot.viewMode || 'initial' : 'initial');
  const layerRefs = useRef({}), current = useRef({}), latestSnapshot = useRef(snapshot), [ready, setReady] = useState(false);
  const compareTrigger = useRef(null);
  const resultList = useRef(null), detailHeading = useRef(null), searchInput = useRef(null);
  const [searchExpanded, setSearchExpanded] = useState(() => window.matchMedia('(min-width: 769px)').matches);
  const [toolsExpanded, setToolsExpanded] = useState(() => window.matchMedia('(min-width: 769px)').matches);
  const [slowLoading, setSlowLoading] = useState(false);
  const [compareOpen, setCompareOpen] = useState(restore && Boolean(snapshot.compareOpen));
  const [compareIds, setCompareIds] = useState(restore ? snapshot.compareIds || [] : []);
  const [browseEvents, setBrowseEvents] = useState(false), [fitRequest, setFitRequest] = useState(null);
  const appliedLocate = useRef(null);
  const eventRecords = references.filter(item => item.properties.entity_id === eventId);
  const comparisonIds = [...new Set([...compareIds, ...eventRecords.map(item => item.id)])]
    .filter(id => eventRecords.some(item => item.id === id)).slice(0, 2);
  const records = useMemo(() => references.filter(item => item.properties.entity_id === eventId
    && (!query.trim() || `${item.properties.label} ${translate(item.properties.label, 'en')} ${item.properties.originalName || item.properties.name || ''} ${associationLabel(item)} ${translate(associationLabel(item), 'en')}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))), [references, eventId, query, locale]);
  const selected = records.find(item => item.id === selectedId);
  const coincident = selected ? records.filter(item => item.geometry.coordinates.every((number, index) => number === selected.geometry.coordinates[index])) : [];
  const nearby = records.filter(item => clusterIds.includes(item.id));
  const choices = nearby.length > 1 ? nearby : coincident;
  const sameCoordinate = choices.length > 1 && choices.every(item => item.geometry.coordinates.every((number, index) => number === choices[0].geometry.coordinates[index]));
  current.current = { locale, selectedId, records, label: selected ? t(selected.properties.label) : '', clusterLabel: t('附近地点记录') };
  latestSnapshot.current = { ...latestSnapshot.current, originEventId, eventId, query, selectedId, viewMode: viewMode.current, compareOpen, compareIds: comparisonIds };

  const takeMeasurement = coordinate => {
    const points = measurePoints.current.length === 2 ? [] : measurePoints.current;
    points.push(coordinate); measurePoints.current = points;
    measurement.current.clear();
    points.forEach(point => measurement.current.addFeature(new Feature(new Point(fromLonLat(point)))));
    if (points.length === 2) {
      const view = map.current.getView();
      const arc = greatCircleArc(...points[0], ...points[1], view.getProjection(), (view.getResolution() / 2) ** 2);
      measurement.current.addFeature(new Feature(new LineString(arc, 'XY')));
      setDistance(getDistance(points[0], points[1]));
    } else setDistance(null);
  };
  const measureAction = useRef(takeMeasurement); measureAction.current = takeMeasurement;

  useEffect(() => {
    let live = true;
    let generation = 0, controller;
    const background = new VectorImageLayer({ imageRatio: 1.5, declutter: true, style: (feature, resolution) => {
      const physical = naturalEarthStyle(feature, resolution);
      if (!physical) return null;
      const label = naturalEarthLabelStyle(feature, resolution, current.current.locale);
      return label ? [physical, label] : physical;
    } });
    layerRefs.current.basemap = background;
    const newBasemap = () => {
      controller?.abort(); controller = new AbortController();
      const currentGeneration = ++generation;
      const states = { ter: 'loading', cta: 'loading' };
      let loaded = false;
      setLayerStates(states);
      const physical = createNaturalEarthSource(controller.signal, count => {
        if (!live || currentGeneration !== generation) return;
        loaded = true;
        if (target.current) target.current.dataset.basemapFeatures = String(count);
      }, () => {
        if (!live || currentGeneration !== generation) return;
        setLayerStates({ ter: 'error', cta: 'error' });
      });
      background.setSource(physical);
      layerRefs.current.finish = () => {
        if (!live || currentGeneration !== generation) return;
        if (loaded && states.ter === 'loading') { states.ter = 'ready'; states.cta = 'ready'; setLayerStates({ ...states }); }
      };
    };
    newBasemap();
    const clusters = new Cluster({ source: source.current, distance: 24, minDistance: 0 });
    const points = new VectorLayer({ source: clusters, style: feature => {
      const members = feature.get('features');
      const ids = members.flatMap(item => item.get('ids')), active = ids.includes(current.current.selectedId);
      const traditional = members.every(item => item.get('traditional'));
      const color = ids.length > 1 ? '#59412e' : traditional ? '#496d75' : '#983e2c';
      const options = { radius: ids.length > 1 ? 13 : active ? 10 : 8, fill: new Fill({ color: active ? color : '#f5efdf' }), stroke: new Stroke({ color, width: 2 }) };
      const marker = new Style({ image: traditional ? new RegularShape({ ...options, points: 4 }) : new Circle(options),
        text: new Text({ text: ids.length > 1 ? String(ids.length) : '·', font: 'bold 12px sans-serif', fill: new Fill({ color: active ? '#fff7e5' : color }) }) });
      if (!active) return marker;
      const pixel = map.current?.getPixelFromCoordinate(feature.getGeometry().getCoordinates()) || [150, 100];
      const width = map.current?.getSize()?.[0] || 300;
      const align = pixel[0] < 100 ? 'left' : pixel[0] > width - 100 ? 'right' : 'center';
      return [marker, new Style({ text: new Text({ text: members.length > 1 ? `${current.current.clusterLabel} · ${ids.length}` : current.current.label, font: '14px sans-serif', textAlign: align,
        offsetX: align === 'left' ? 12 : align === 'right' ? -12 : 0, offsetY: pixel[1] < 30 ? 22 : -20,
        fill: new Fill({ color: '#702f24' }), stroke: new Stroke({ color: '#f5efdf', width: 4 }) }) })];
    } });
    const ruler = new VectorLayer({ source: measurement.current, style: new Style({ stroke: new Stroke({ color: '#496d75', width: 2, lineDash: [6, 4] }), image: new Circle({ radius: 5, fill: new Fill({ color: '#496d75' }) }) }) });
    const linkedRecord = references.find(record => record.id === currentReferenceId && record.properties.entity_id === originEventId);
    const instance = new Map({ target: target.current, layers: [background, points, ruler], controls: [new ScaleLine({ units: 'metric' }), new Attribution({ collapsible: false })],
      interactions: interactions({ doubleClickZoom: false }), view: new View({ projection: 'EPSG:3857', center: restore && snapshot.center || fromLonLat(linkedRecord?.geometry.coordinates || geographyMapConfig.initialCenter), zoom: restore ? snapshot.zoom ?? geographyMapConfig.initialZoom : linkedRecord ? 7 : geographyMapConfig.initialZoom, minZoom: 1, maxZoom: geographyMapConfig.maxZoom, extent: worldExtent, constrainOnlyCenter: false, smoothExtentConstraint: false, smoothResolutionConstraint: false, enableRotation: false }) });
    map.current = instance; layerRefs.current.newBasemap = newBasemap;
    instance.on('rendercomplete', () => layerRefs.current.finish?.());
    instance.on('movestart', () => { if (instance.getView().getInteracting()) viewMode.current = 'local'; });
    instance.on('pointermove', event => { if (!event.dragging) setPosition(toLonLat(event.coordinate)); });
    instance.on('singleclick', event => {
      const coordinate = toLonLat(event.coordinate); setPosition(coordinate);
      if (measureMode.current) { measureAction.current(coordinate); return; }
      const hit = instance.forEachFeatureAtPixel(event.pixel, feature => feature, { layerFilter: layer => layer === points, hitTolerance: 10 });
      if (hit) {
        const ids = hit.get('features').flatMap(item => item.get('ids'));
        setClusterIds(ids.length > 1 ? ids : []);
        setSelectedId(ids.includes(current.current.selectedId) ? current.current.selectedId : ids[0]);
      } else setClusterIds([]);
    });
    instance.on('moveend', () => {
      setClusterIds([]);
      target.current.dataset.extent = JSON.stringify(transformExtent(instance.getView().calculateExtent(instance.getSize()), 'EPSG:3857', 'EPSG:4326'));
      target.current.dataset.center = JSON.stringify(toLonLat(instance.getView().getCenter()));
      latestSnapshot.current = { ...latestSnapshot.current, center: instance.getView().getCenter(), zoom: instance.getView().getZoom() };
      setPosition(toLonLat(instance.getView().getCenter()));
    });
    const observer = new ResizeObserver(() => {
      if (!target.current?.clientWidth || !target.current?.clientHeight) return;
      instance.updateSize();
      if (viewMode.current === 'national') applyNational(instance);
    }); observer.observe(target.current);
    setReady(true);
    return () => { live = false; controller?.abort(); onSnapshot({ ...latestSnapshot.current, center: instance.getView().getCenter(), zoom: instance.getView().getZoom() }); observer.disconnect(); instance.setTarget(undefined); instance.dispose(); clusters.setSource(null); map.current = null; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const instance = map.current;
    if (!visible) { instance.setTarget(undefined); return; }
    instance.setTarget(target.current);
    const frame = requestAnimationFrame(() => {
      instance.updateSize();
      if (viewMode.current === 'national') applyNational(instance);
      else instance.render();
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, visible]);

  const changeEvent = (id, clearSelection = true) => {
    setEventId(id); setQuery(''); if (clearSelection) setSelectedId(null); setClusterIds([]); setCompareOpen(false); setCompareIds([]);
    measurement.current.clear(); measurePoints.current = []; setDistance(null);
    measureMode.current = false; setMeasuring(false);
    setBrowseEvents(false);
  };
  useEffect(() => { if (originEventId !== eventId) changeEvent(originEventId, false); }, [originEventId]);
  useEffect(() => { setClusterIds([]); }, [query]);
  useEffect(() => {
    setEmptyNotice(false);
    if (!visible || transitioning || eventRecords.length) return;
    setEmptyNotice(true);
    const timer = window.setTimeout(() => setEmptyNotice(false), EMPTY_RECORD_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [visible, transitioning, eventId, eventRecords.length]);

  useEffect(() => {
    source.current.clear();
    source.current.addFeatures(groupReferences(records).map(group => new Feature({ geometry: new Point(fromLonLat(group[0].geometry.coordinates)), ids: group.map(item => item.id), traditional: group.every(item => item.properties.association_type === 'local_tradition') })));
  }, [records, ready]);
  useEffect(() => { source.current.changed(); }, [selectedId]);
  useEffect(() => {
    if (!visible) return;
    const list = resultList.current;
    const row = list && [...list.querySelectorAll('[data-candidate-id]')].find(node => node.dataset.candidateId === selectedId);
    if (!row) return;
    const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + row.offsetHeight - list.clientHeight;
  }, [selectedId, records, visible]);
  useEffect(() => {
    setSlowLoading(false);
    if (!visible || tilesReady || loadError) return;
    const timer = window.setTimeout(() => setSlowLoading(true), 10000);
    return () => window.clearTimeout(timer);
  }, [visible, tilesReady, loadError]);
  const nationwide = () => {
    setClusterIds([]);
    viewMode.current = 'national';
    if (map.current) applyNational(map.current);
  };
  const initialView = () => {
    viewMode.current = 'initial'; setClusterIds([]);
    const view = map.current?.getView();
    view?.setCenter(fromLonLat(geographyMapConfig.initialCenter));
    view?.setZoom(geographyMapConfig.initialZoom);
  };
  const fit = () => {
    if (!map.current || !records.length) return;
    viewMode.current = 'local';
    map.current.getView().fit(source.current.getExtent(), { padding: [56, 56, 56, 56], maxZoom: 7.5, duration: 0 });
  };
  const locate = record => {
    setSelectedId(record.id); setClusterIds([]); viewMode.current = 'local';
    map.current?.getView().setCenter(fromLonLat(record.geometry.coordinates));
    map.current?.getView().setZoom(Math.max(7, map.current.getView().getZoom()));
  };
  useEffect(() => {
    if (!ready || !visible || !locateRequest || appliedLocate.current === locateRequest || eventId !== originEventId) return;
    const record = eventRecords.find(item => item.id === locateRequest.id);
    if (!record) return;
    appliedLocate.current = locateRequest;
    setQuery(''); locate(record);
    const frame = requestAnimationFrame(() => { detailHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); detailHeading.current?.focus({ preventScroll: true }); });
    return () => cancelAnimationFrame(frame);
  }, [ready, visible, locateRequest, eventId, originEventId]);
  useEffect(() => {
    if (!ready || !visible || fitRequest !== eventId || !records.length) return;
    fit(); setFitRequest(null);
    target.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); target.current?.focus({ preventScroll: true });
  }, [ready, visible, fitRequest, eventId, records]);
  useEffect(() => { layerRefs.current.basemap?.changed(); }, [locale]);
  const retryBasemap = () => {
    layerRefs.current.newBasemap();
  };
  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(referenceCollection(records), null, 2)], { type: 'application/geo+json' }));
    const link = document.createElement('a'); link.href = url; link.download = `shanhai-${eventId}-references.geojson`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const unlocated = unlocatedStories(catalog);
  const availableEvents = events.map(event => ({ ...event, count: references.filter(record => record.properties.entity_id === event.id).length })).filter(event => event.count);
  const activeEvent = events.find(event => event.id === eventId);
  const traditionCount = records.filter(record => record.properties.association_type === 'local_tradition').length;
  const researchCount = records.length - traditionCount;
  return <div className="geography-atlas" data-ready={ready} data-event-id={eventId} data-basemap-state={loadError ? 'error' : tilesReady ? 'ready' : 'loading'} data-basemap-provider="natural-earth" data-terrain-state={layerStates.ter} data-labels-state={layerStates.cta}>
    {fromSearch && !selected && <button className="geo-return-search" type="button" onClick={onReturnToSearch}>{t('返回搜索结果')}</button>}
    <div className="geo-tools geo-primary"><label>{t('事件')}<select aria-label={t('地理事件')} value={eventId} onChange={event => { changeEvent(event.target.value); onEventChange(event.target.value); }}>{catalog.stages.map(stage => <optgroup key={stage.id} label={`${stage.id} ${t(stage.title)}`}>{events.filter(event => event.properties.stage_id === stage.id).map(event => <option key={event.id} value={event.id}>{t(event.properties.name)}</option>)}</optgroup>)}</select></label>
      <div className="geo-view-actions"><button onClick={initialView}>{t('初始视野')}</button><button onClick={nationwide}>{t('全国总览')}</button><button onClick={fit} disabled={!records.length} aria-label={t('查看本事件地点')}>{t('事件地点')}</button><button onClick={() => { viewMode.current = 'local'; map.current?.getView().setZoom(map.current.getView().getZoom() + 1); }} aria-label={t('地理地图放大')}>＋</button><button onClick={() => { viewMode.current = 'local'; map.current?.getView().setZoom(map.current.getView().getZoom() - 1); }} aria-label={t('地理地图缩小')}>−</button></div>
    </div>
    <p className="geo-legend"><span>◆ {t('地方传说')}</span><span>● {t('地理考证')}</span><span>③ {t('聚合记录')}</span></p>
    <p className="geo-note geo-basemap-note">{t('现代地理参照，古风绘制')}</p>
    <div className="geo-map-stage"><div className="geo-map" ref={target} style={{ '--geo-paper': `url("${paperTexture}")` }} tabIndex={0} onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-'].includes(event.key)) viewMode.current = 'local'; }} role="region" aria-label={t('真实地理参考地图')} /><span className="geo-north" aria-label={t('地图北向')}>{t('北 ↑')}</span><ChapterNotice change={transitioning} title={catalog.stages.find(stage => stage.id === chapterId)?.title} />{emptyNotice && <div className="geo-empty-notice" role="status"><b>{t('暂无记录')}</b><span>{t('当前资料尚未提供可靠关联地点')}</span></div>}</div>
    <div className="geo-readout"><span>{t('经度、纬度')} · {coordinates(position)}°</span><span>WGS84 · EPSG:4326 / 3857</span></div>
    {!eventRecords.length && <section className="geo-empty-state" aria-label={t('暂无可定位的关联地点')}><h3><BlurRevealText revealKey="components/GeographyMap.jsx:1" variant="inline" text={<>{activeEvent?.properties.name} · {t('暂无可定位的关联地点')}</>} /></h3><p>{t('目前没有可展示的可靠坐标。你仍可阅读故事，或选择其他事件查看地点资料。')}</p><div className="geo-empty-actions"><button type="button" onClick={event => onOpen(eventId, event.currentTarget)}>{t('阅读本故事')}</button><button type="button" aria-expanded={browseEvents} aria-controls="geo-available-events" onClick={() => setBrowseEvents(value => !value)}>{t('浏览有地点资料的事件')}</button></div>{browseEvents && <div id="geo-available-events" className="geo-available-events">{availableEvents.map(event => <button type="button" key={event.id} data-available-event={event.id} onClick={() => { changeEvent(event.id); onEventChange(event.id); setFitRequest(event.id); }}><BlurRevealText variant="inline" revealKey={`geo-available:${event.id}`} text={event.properties.name} /><small>{event.count} {t('条地点资料')}</small></button>)}</div>}</section>}
    {readingActions}
    {!tilesReady && !loadError && <p className="geo-load-status" role="status">{t(slowLoading ? '底图加载较慢，地点资料仍可查看。' : '正在加载本地底图…')}</p>}
    {selected && <div className="geo-selection"><p role="status"><strong>{t(selected.properties.label)}</strong><span>{t(associationLabel(selected))} · {t('参考坐标，非事件发生点')}</span></p><button onClick={() => { detailHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); detailHeading.current?.focus({ preventScroll: true }); }}>{t('查看地点资料')}</button>
      {choices.length > 1 && <div className={sameCoordinate ? 'geo-coincident' : 'geo-cluster-choices'} role="group" aria-label={t(sameCoordinate ? '同坐标关联记录' : '附近地点记录')}><span>{t(sameCoordinate ? '同坐标关联记录' : '附近地点记录')} · {choices.length}</span>{!sameCoordinate && <p>{t('仅为屏幕聚合，各记录仍使用原始坐标。')}</p>}{choices.map(record => <button key={record.id} data-coincident-id={sameCoordinate ? record.id : undefined} data-cluster-id={record.id} aria-pressed={record.id === selectedId} onClick={() => setSelectedId(record.id)}>{t(record.properties.label)} · {t(associationLabel(record))}</button>)}{!sameCoordinate && <button className="geo-cluster-close" onClick={() => { setClusterIds([]); target.current?.focus({ preventScroll: true }); }}>{t('收起附近记录')}</button>}</div>}
    </div>}
    <RevealDetails className="geo-search" open={searchExpanded} onToggle={event => setSearchExpanded(event.currentTarget.open)}><summary><BlurRevealText variant="inline" revealKey="components/GeographyMap.jsx:summary" text={t('搜索地点')} />{query.trim() && <span> · {query} · {records.length}/{eventRecords.length}</span>}</summary><div className="geo-tools"><input ref={searchInput} aria-label={t('搜索地理参考点')} placeholder={t('搜索本事件地点或类型')} value={query} maxLength={100} onChange={event => setQuery(event.target.value)} />{query && <button onClick={() => { setQuery(''); searchInput.current?.focus(); }}>{t('清除搜索')}</button>}</div></RevealDetails>
    <RevealDetails className="geo-analysis" open={toolsExpanded} onToggle={event => { setToolsExpanded(event.currentTarget.open); if (!event.currentTarget.open) { measureMode.current = false; setMeasuring(false); } }}><summary><BlurRevealText variant="inline" revealKey="components/GeographyMap.jsx:summary" text={t('更多地图工具')} />{measuring && <span> · {t('测距中')}</span>}{!toolsExpanded && distance !== null && <span> · {t('球面距离')} {(distance / 1000).toFixed(2)} km</span>}</summary><div className="geo-tools geo-secondary">
      <button aria-pressed={measuring} onClick={() => { measureMode.current = !measuring; setMeasuring(!measuring); }}>{t('两点测距')}</button>
      {measuring && <button onClick={() => measureAction.current(toLonLat(map.current.getView().getCenter()))}>{t('以视图中心取点')}</button>}
      {(measuring || distance !== null) && <button onClick={() => { measurement.current.clear(); measurePoints.current = []; setDistance(null); }}>{t('清除量测')}</button>}
      <button onClick={exportData} disabled={!records.length}>{t('导出参考点 GeoJSON')}</button>
    </div>
    {measuring && <p className="geo-note">{t('在地图点选两个位置，或移动地图后用视图中心取点。量测为现代参考点之间的球面距离，不是古代行程。')}</p>}
    {distance !== null && <p className="geo-distance" role="status">{t('球面距离')} · {(distance / 1000).toFixed(2)} km</p>}
    <p className="geo-note">{t('每次探索一个事件：地点表示地方传说或地理考证关联，不证明事件发生。')}</p><p className="geo-note">{t('重合点显示数量，详情按条目区分类型。')}</p></RevealDetails>
    {loadError && <p role="alert">{t('本地自然地理底图加载失败；地点资料仍可查询。')} <button onClick={retryBasemap}>{t('重试地理底图')}</button></p>}
    <div className="geo-result-actions"><p role="status">{t('参考点')} · {records.length}/{eventRecords.length}</p><button ref={compareTrigger} aria-expanded={compareOpen && comparisonIds.length === 2} aria-controls="geo-comparison" disabled={eventRecords.length < 2} onClick={() => setCompareOpen(value => !value)}>{t('对照本事件资料')}</button></div>
    {records.length > 0 && <div className="geo-evidence-summary" aria-label={locale === 'en' ? 'Evidence breakdown' : '证据类型分布'}>
      <div className="geo-evidence-bar" aria-hidden="true">
        {traditionCount > 0 && <span className="geo-bar-tradition" style={{ flexGrow: traditionCount }} />}
        {researchCount > 0 && <span className="geo-bar-research" style={{ flexGrow: researchCount }} />}
      </div>
      <div className="geo-evidence-counts">
        <span className="geo-count-tradition"><i aria-hidden="true" />{t('地方传说')} · {traditionCount}</span>
        <span className="geo-count-research"><i aria-hidden="true" />{t('地理考证')} · {researchCount}</span>
      </div>
    </div>}
    <div className="geo-results"><section aria-label={t('地理查询结果')}>
      <div className="geo-result-list" ref={resultList}>{records.map(record => <button key={record.id} data-candidate-id={record.id} data-association={record.properties.association_type} aria-pressed={selected?.id === record.id} aria-controls="geo-place-detail" onClick={() => locate(record)}><b><BlurRevealText revealKey="components/GeographyMap.jsx:4" variant="inline" text={<>{t(record.properties.label)}</>} /></b><small>{t(associationLabel(record))}</small></button>)}</div>
      {!records.length && <p>{t(query ? '本事件没有匹配的参考点，请清除搜索。' : '本事件暂无可靠地点资料；保留故事阅读，不推测坐标。')}{query && <button className="geo-clear-filter" type="button" onClick={() => { setQuery(''); searchInput.current?.focus({ preventScroll: true }); }}>{t('清除地点筛选')}</button>}</p>}
    </section><section className="geo-reference" id="geo-place-detail" aria-label={t('参考点依据')}>
      {selected ? <><div className="geo-detail-heading"><h3 tabIndex={-1} ref={detailHeading}><BlurRevealText revealKey="components/GeographyMap.jsx:2" variant="inline" text={<>{t(selected.properties.label)}</>} /></h3>{fromSearch && <button className="geo-return-search" type="button" onClick={onReturnToSearch}>{t('返回搜索结果')}</button>}<button onClick={() => { target.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); target.current?.focus({ preventScroll: true }); }}>{t('返回地图')}</button></div><GeographicEvidence key={selected.id} record={selected} />
        <button onClick={() => onOpen(selected.properties.entity_id)}>{t('查看关联故事与出处')}</button>
      </> : <p>{t('选择地图标记或列表条目，查看传说版本、地理考证与位置精度。')}</p>}
    </section></div>
    {compareOpen && comparisonIds.length === 2 && <GeographyComparison records={eventRecords} ids={comparisonIds} onChange={(index, id) => setCompareIds(comparisonIds.map((value, position) => position === index ? id : value))} onClose={() => { setCompareOpen(false); compareTrigger.current?.focus({ preventScroll: true }); }} />}
    <RevealDetails className="geo-unlocated"><summary><BlurRevealText variant="inline" revealKey="components/GeographyMap.jsx:summary" text={t('尚无地理参考点的条目')} /> · {unlocated.length}</summary>{unlocated.map(event => <button key={event.id} onClick={() => onOpen(event.id)}><BlurRevealText variant="inline" revealKey={`geo-unlocated:${event.id}`} text={t(event.properties.name)} /></button>)}</RevealDetails>
    <p className="geo-attribution">{t('底图：Natural Earth；地点为传说或考证关联，不是历史事件定位证明。')} <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">{t('Natural Earth · 自然地理资料')}</a></p>
  </div>;
}
