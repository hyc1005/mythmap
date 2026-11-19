"""Build transparent WebP display variants from reviewed woodcut originals."""
import argparse
import json
from pathlib import Path

from PIL import Image

frontend = Path(__file__).resolve().parents[2]
sources = frontend / 'artwork-source/woodcut-refinement'
public = frontend / 'public'
destination = public / 'data/atlas/refined'
sizes = {'full': 1280, 'card': 320, 'preview': 480, 'map': 128}
margin_share = .06


def variants_for(asset):
    if asset.get('variants'):
        return {variant: sizes[variant] for variant in asset['variants']}
    if asset['name'].startswith('xiangliu-'):
        return {variant: sizes[variant] for variant in ('full', 'card', 'preview')}
    return {'map': sizes['map']}


def render(source, edge, keep_aspect):
    if keep_aspect:
        margin = round(max(source.size) * margin_share)
        padded = Image.new('RGBA', (source.width + 2 * margin, source.height + 2 * margin), (0, 0, 0, 0))
        padded.alpha_composite(source, (margin, margin))
        image = padded.copy()
        image.thumbnail((edge, edge), Image.Resampling.LANCZOS)
        return image
    image = source.copy()
    image.thumbnail((round(edge * .88), round(edge * .88)), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (edge, edge), (0, 0, 0, 0))
    canvas.alpha_composite(image, ((edge - image.width) // 2, (edge - image.height) // 2))
    return canvas


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only', help='Comma-separated asset names to rebuild; omit to rebuild every reviewed asset')
    only = {name.strip() for name in (parser.parse_args().only or '').split(',') if name.strip()}
    destination.mkdir(parents=True, exist_ok=True)
    manifest_path = frontend / 'src/refined-artwork.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else {}
    for asset in json.loads((sources / 'generation.json').read_text(encoding='utf-8'))['assets']:
        if only and asset['name'] not in only:
            continue
        if asset.get('status') and asset['status'] != 'reviewed':
            continue
        variants = variants_for(asset)
        source_frame = set(asset.get('source_frame', []))
        published = manifest.setdefault(asset['original'], {})
        with Image.open(sources / (asset.get('source', asset['name']) + '.png')) as source:
            assert source.mode == 'RGBA' and source.getchannel('A').getextrema()[0] == 0
            for variant, edge in variants.items():
                image = render(source, edge, variant in source_frame)
                target = destination / (asset['name'] + '-' + variant + '.webp')
                image.save(target, 'WEBP', quality=88, method=6, alpha_quality=100)
                published[variant] = {'path': '/' + target.relative_to(public).as_posix(), 'bytes': target.stat().st_size, 'dimensions': list(image.size)}
    order = ('full', 'card', 'preview', 'map')
    manifest = {logical: {**{key: variants[key] for key in order if key in variants},
                          **{key: value for key, value in variants.items() if key not in order}}
                for logical, variants in manifest.items()}
    manifest_path.write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8', newline='\n')
    print('Prepared transparent WebP assets:', sum(len(variants) for variants in manifest.values()), 'variants,', sum(item['bytes'] for variants in manifest.values() for item in variants.values()), 'bytes')


if __name__ == '__main__':
    main()
