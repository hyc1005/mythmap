import { useState } from 'react';
import { FORM_LABELS } from '../bestiary';

const FORM_COLORS = {
  beast: 'var(--ochre)',
  bird: 'var(--pine)',
  fish: 'var(--water)',
  serpent: 'var(--plum)',
  hybrid: 'var(--verm)',
  other: 'var(--slate-ink)',
};

const BOOK_PALETTE = [
  'var(--verm)',
  'var(--ochre)',
  'var(--water)',
  'var(--pine)',
  'var(--plum)',
  'var(--slate-ink)',
];

export default function BestiaryDistribution({ facets, filters, books, locale, onSelect }) {
  const [dimension, setDimension] = useState('form');
  const en = locale === 'en';
  const label = (zh, enText) => (en ? enText : zh);

  const items = dimension === 'form'
    ? Object.entries(FORM_LABELS)
        .map(([key, labels]) => ({
          key,
          name: labels[locale] || labels.zh,
          count: facets.form.get(key) || 0,
          color: FORM_COLORS[key] || 'var(--slate-ink)',
          active: filters.form === key,
        }))
        .filter(item => item.count > 0)
    : books
        .map(([key, name], idx) => ({
          key,
          name,
          count: facets.book.get(key) || 0,
          color: BOOK_PALETTE[idx % BOOK_PALETTE.length],
          active: filters.book === key,
        }))
        .filter(item => item.count > 0);

  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return null;

  const hasActiveInDimension = dimension === 'form' ? Boolean(filters.form) : Boolean(filters.book);
  const toggleItem = key => {
    if (dimension === 'form') onSelect({ form: filters.form === key ? '' : key });
    else onSelect({ book: filters.book === key ? '' : key });
  };

  return (
    <div className="bestiary-viz" aria-label={label('异兽分布概览', 'Bestiary distribution overview')}>
      <div className="bestiary-viz-head">
        <span className="bestiary-viz-title">
          {label('分布概览', 'Distribution')}
          <small>{label('点击色段或标签即可筛选', 'Select a segment to filter')}</small>
        </span>
        <div className="bestiary-viz-modes" role="group" aria-label={label('切换分布维度', 'Switch distribution dimension')}>
          <button
            type="button"
            aria-pressed={dimension === 'form'}
            onClick={() => setDimension('form')}
          >
            {label('按形貌', 'By form')}
          </button>
          <button
            type="button"
            aria-pressed={dimension === 'book'}
            onClick={() => setDimension('book')}
          >
            {label('按篇目', 'By classic')}
          </button>
        </div>
      </div>

      <div className="bestiary-viz-bar" role="group" aria-label={dimension === 'form' ? label('形貌占比条', 'Form proportion bar') : label('篇目占比条', 'Classic proportion bar')}>
        {items.map(item => {
          const pct = (item.count / total) * 100;
          const pctLabel = Math.max(1, Math.round(pct));
          return (
            <button
              key={item.key}
              type="button"
              className="bestiary-viz-seg"
              data-active={item.active}
              data-dimmed={hasActiveInDimension && !item.active}
              style={{ flexGrow: item.count, '--seg-color': item.color }}
              aria-pressed={item.active}
              aria-label={`${item.name} · ${item.count} (${pctLabel}%)`}
              title={`${item.name} · ${item.count} (${pctLabel}%)`}
              onClick={() => toggleItem(item.key)}
            />
          );
        })}
      </div>

      <div className="bestiary-viz-legend">
        {items.map(item => {
          const pct = Math.max(1, Math.round((item.count / total) * 100));
          return (
            <button
              key={item.key}
              type="button"
              className="bestiary-viz-chip"
              data-active={item.active}
              data-dimmed={hasActiveInDimension && !item.active}
              aria-pressed={item.active}
              style={{ '--seg-color': item.color }}
              onClick={() => toggleItem(item.key)}
            >
              <i className="bestiary-viz-dot" aria-hidden="true" />
              <span>{item.name}</span>
              <span className="bestiary-viz-num">{item.count}</span>
              <small>{pct}%</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
