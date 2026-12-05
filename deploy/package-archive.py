"""Create or verify an archive from an exact deployment package file list."""
import argparse
import hashlib
from pathlib import Path, PurePosixPath
import re
import shutil
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

LAUNCHER = '\u4e00\u952e\u90e8\u7f72'
ROOT_FILES = {'Deploy.ps1', 'deploy.sh', 'serve.py', 'README.md', 'SHA256SUMS', 'PACKAGE-INFO.txt',
              *(LAUNCHER + suffix for suffix in ('.cmd', '.command', '.sh'))}


def checksums(lines):
    result = {}
    for line in lines.splitlines():
        match = re.fullmatch(r'([0-9a-f]{64})  (site/.+)', line)
        if not match:
            raise ValueError(f'Malformed checksum line: {line}')
        digest, name = match.groups()
        path = PurePosixPath(name)
        if path.as_posix() != name or '..' in path.parts or '\\' in name or name in result:
            raise ValueError(f'Invalid or duplicate checksum path: {name}')
        result[name] = digest
    required = {'site/index.html', 'site/opening-film.html', 'site/data/myth-world.json',
                'site/data/geography/natural-earth-50m-v5.1.2.geojson'}
    if not required <= result.keys() or not any(name.startswith('site/assets/') for name in result):
        raise ValueError('Missing required site files')
    return result


def digest(stream):
    result = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        result.update(chunk)
    return result.hexdigest()


def create(stage, zip_path):
    expected = checksums((stage / 'SHA256SUMS').read_text(encoding='utf-8'))
    paths = list(stage.rglob('*'))
    if any(path.is_symlink() for path in paths):
        raise ValueError('The stage contains symbolic links')
    files = {path.relative_to(stage).as_posix(): path for path in paths if path.is_file()}
    if files.keys() != ROOT_FILES | expected.keys():
        raise ValueError(f'Stage file list differs: {sorted(files.keys() ^ (ROOT_FILES | expected.keys()))}')
    with ZipFile(zip_path, 'x', compression=ZIP_DEFLATED) as archive:
        for name, path in sorted(files.items()):
            executable = name in ROOT_FILES and path.suffix in {'.sh', '.command'}
            entry = ZipInfo.from_file(path, name)
            entry.create_system = 3
            entry.external_attr = (0o100755 if executable else 0o100644) << 16
            entry.compress_type = ZIP_DEFLATED
            with path.open('rb') as stream, archive.open(entry, 'w') as target:
                shutil.copyfileobj(stream, target)
    verify(zip_path)


def verify(zip_path):
    with ZipFile(zip_path) as archive:
        expected = checksums(archive.read('SHA256SUMS').decode('utf-8'))
        names = archive.namelist()
        if len(names) != len(set(names)) or set(names) != ROOT_FILES | expected.keys():
            raise ValueError('Archive file list differs from the deployment manifest')
        for name, checksum in expected.items():
            with archive.open(name) as stream:
                if digest(stream) != checksum:
                    raise ValueError(f'Archive checksum mismatch: {name}')
    print(f'Verified {len(expected)} site files in {zip_path}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--stage', type=Path)
    args = parser.parse_args()
    if args.stage is None:
        verify(args.archive)
    else:
        create(args.stage, args.archive)
