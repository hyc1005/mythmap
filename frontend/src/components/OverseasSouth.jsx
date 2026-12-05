import { useEffect } from 'react';
import { useLocale } from '../i18n';
import book from '../overseas-south.json';
import { httpsUrl } from '../external-url';

const editionUrl = httpsUrl(book.revision);

export default function OverseasSouth({ reading, onOpen }) {
  const { locale } = useLocale();
  const english = locale === 'en';
  const label = (zh, en) => english ? en : zh;
  useEffect(() => {
    const reveal = () => {
      const id = window.location.hash.slice(1);
      if (id === 'overseas-south' || book.records.some(record => record.id === id)) {
        const target = document.getElementById(id);
        if (target?.tagName === 'DETAILS') target.open = true;
        target?.scrollIntoView({ block: 'start' });
      }
    };
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, []);

  return <section id="overseas-south" className="overseas-reader" aria-labelledby="overseas-south-title">
    <header>
      <span className="section-eyebrow">03 · {label('海经试读', 'Overseas Excerpts')}</span>
      <h2 id="overseas-south-title">{label('海外南经', 'Overseas South')}</h2>
      <p>{label('卷六 · 卷首四段选读。从四海的方位读到羽民、司夜神人与畢方。', 'Volume six · Four opening excerpts, from the bearings of the Four Seas to the Feathered People, the night guardians and Bifang.')}</p>
      {editionUrl
        ? <a href={editionUrl}>{label('查看四部丛刊本录文', 'Open the fixed edition transcription')}</a>
        : <span>{label('四部丛刊本录文', 'Fixed edition transcription')}</span>}
    </header>
    <ol>{book.records.map(record => {
      const pages = [...new Set(record.lines.map(line => line.page))];
      const annotations = record.lines.flatMap(line => line.annotations);
      const read = reading.read.includes(record.id);
      const favorite = reading.favorites.includes(record.id);
      return <li key={record.id}><details id={record.id}>
        <summary>{record.title[locale]}{read && <small>{label('已读', 'Read')}</small>}</summary>
        <p>{record.note[locale]}</p>
        <h3>{label('原文', 'Original text')}</h3>
        <blockquote lang="lzh">{record.lines.map(line => line.text).join('')}</blockquote>
        {annotations.length > 0 && <details className="overseas-commentary">
          <summary>{label('郭璞注文（按影印行次）', 'Guo Pu’s commentary in scan line order')}</summary>
          <ul lang="lzh">{annotations.map((note, index) => <li key={index}>{note}</li>)}</ul>
        </details>}
        <div className="overseas-actions">
          {pages.map(page => <a key={page} href={`https://zh.wikisource.org/wiki/${encodeURIComponent(page).replaceAll('%2F', '/')}`}>
            {label('影印页', 'Scan page')} {page.split('/').at(-1)}
          </a>)}
          <button type="button" aria-pressed={read} onClick={() => reading.toggleRead(record.id)}>{label('标为已读', 'Mark as read')}</button>
          <button type="button" aria-pressed={favorite} onClick={() => reading.toggleFavorite(record.id)}>{label('收藏', 'Save')}</button>
          {record.id === 'overseas-south-night-watch' && <button type="button" onClick={event => onOpen('beast-bifang', event.currentTarget)}>
            {label('对读西山经 · 毕方', 'Compare Bifang in the Western Mountains')}
          </button>}
        </div>
      </details></li>;
    })}</ol>
  </section>;
}
