"""Verify or restore the full volume-one facsimile references."""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / 'data/reference-scans/nanshan'
MANIFEST = FOLDER / 'sources.json'


def sha256(raw):
    return hashlib.sha256(raw).hexdigest()


def replace_file(path, raw):
    temporary = None
    try:
        with NamedTemporaryFile(dir=path.parent, delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(raw)
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def restore(records):
    import requests
    from bs4 import BeautifulSoup
    from PIL import Image

    with requests.Session() as session:
        session.headers['User-Agent'] = 'ShanhaiAtlasContentAudit/1.0 (local research with attribution)'
        for page in range(16, 33):
            target = FOLDER / f'page-{page}.jpg'
            record = records.get(page)
            if record and target.is_file() and sha256(target.read_bytes()) == record['sha256']:
                continue
            if record:
                image_url = record['image_url']
            else:
                url = f'https://zh.wikisource.org/wiki/Page:Sibu_Congkan0465-郭璞-山海經-2-1.djvu/{page}'
                response = session.get(url, timeout=40)
                response.raise_for_status()
                soup = BeautifulSoup(response.text, 'html.parser')
                img = next((item for item in soup.find_all('img') if f'page{page}-1280px' in item.get('src', '')), None)
                if img is None:
                    raise ValueError(f'Page {page}: could not find the facsimile image')
                image_url = urljoin(url, img['src'])
            image = session.get(image_url, timeout=60)
            image.raise_for_status()
            with Image.open(BytesIO(image.content)) as decoded:
                if decoded.format != 'JPEG':
                    raise ValueError(f'Page {page}: expected a JPEG scan')
                decoded.load()
            digest = sha256(image.content)
            if record and digest != record['sha256']:
                raise ValueError(f'Page {page}: download differs from the recorded SHA-256')
            replace_file(target, image.content)
            if not record:
                records[page] = {'page': page, 'url': url, 'image_url': image_url, 'local_path': target.relative_to(ROOT).as_posix(), 'sha256': digest}
                raw = json.dumps([records[key] for key in sorted(records)], ensure_ascii=False, indent=2) + '\n'
                replace_file(MANIFEST, raw.encode('utf-8'))
            print(f'Retained scan {page}', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    rows = json.loads(MANIFEST.read_bytes())
    records = {row['page']: row for row in rows}
    if len(records) != len(rows) or any(not isinstance(page, int) or not 16 <= page <= 32 for page in records):
        raise ValueError('Invalid or duplicate Nanshan scan page')
    for page, record in records.items():
        if record['local_path'] != (FOLDER / f'page-{page}.jpg').relative_to(ROOT).as_posix():
            raise ValueError(f'Page {page}: unexpected facsimile path')
    if not args.check:
        restore(records)
    for page in range(16, 33):
        scan = FOLDER / f'page-{page}.jpg'
        if page not in records or not scan.is_file() or sha256(scan.read_bytes()) != records[page]['sha256']:
            raise ValueError(f'Page {page}: missing scan or SHA-256 mismatch')
    print(f'PASS: {len(records)} Nanshan facsimile scans')


if __name__ == '__main__':
    main()
