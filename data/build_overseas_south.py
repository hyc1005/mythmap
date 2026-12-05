"""Extract the published Overseas South pilot from the fixed transcription."""

import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'data/shanhaijing-reference.json'
OUTPUT = ROOT / 'frontend/src/overseas-south.json'

# Zero-based source lines, excluding the volume heading. These excerpts preserve
# the transcription's line divisions and cover only the opening of volume six.
SECTIONS = (
    ('four-seas', '四海与方位', 'The Four Seas and their bearings', 1, 5,
     '篇首写日月、星辰与四时，再把本篇叙述范围从西南隅划到东南隅。',
     'The opening describes the celestial cycles, then traces the scope of this account from the southwest corner to the southeast.'),
    ('south-mountain', '结匈国、南山与比翼鸟', 'Jiexiong, South Mountain and the paired birds', 5, 9,
     '这一段把结匈国、南山与比翼鸟串联起来，并保留「一曰」引出的另一种说法。',
     'This passage links Jiexiong, South Mountain and the paired birds. It also preserves alternative readings introduced by “another account says.”'),
    ('feathered-people', '羽民国', 'The Feathered People', 9, 11,
     '正文记羽民身生羽，并列有长头和长颊两种说法。',
     'The text describes people with feathers and preserves descriptions of both elongated heads and elongated cheeks.'),
    ('night-watch', '二八神人与畢方', 'The sixteen night guardians and Bifang', 11, 15,
     '神人连臂司夜。此篇的畢方写作人面一足，可与西山经的畢方记载对读。',
     'The guardians link arms and watch over the night. This account gives Bifang a human face and one foot. Compare it with the separate Western Mountains account.'),
)

SOURCE_ANCHORS = {
    'four-seas': 'f87472e8c39a9f4ca919bad0111551c35b619d0051efb3360cf18c01210a0a82',
    'south-mountain': '5feba2f4ff8d349b2f728f80d3469f638e996579c75a2400c6648a928314b1e4',
    'feathered-people': '0551367158149e24864c04231322a675c9091fbdcc4c0489046cd252eda20c72',
    'night-watch': '3f09c8834c8c3b07291efc53a5eafd74617c4b9fb8c586a0695f37f3428e1926',
}


def text(value):
    return isinstance(value, str) and bool(value.strip())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    source = json.loads(SOURCE.read_bytes())
    volume = next(volume for volume in source['chapters'] if volume['number'] == 6)
    revision = urlsplit(volume['revision_url'])
    if (volume['title'] != '海外南经' or revision.scheme != 'https'
            or revision.netloc != 'zh.wikisource.org'
            or not parse_qs(revision.query).get('oldid', [''])[0].isdigit()):
        parser.exit(1, 'The Overseas South transcription must point to a fixed Wikisource revision.\n')
    records = []
    for slug, zh, en, start, end, note_zh, note_en in SECTIONS:
        lines = volume['lines'][start:end]
        if not all(map(text, (zh, en, note_zh, note_en))) or len(lines) != end - start:
            parser.exit(1, f'{slug}: missing title, note or source lines.\n')
        excerpt = [{key: line[key] for key in ('text', 'annotations', 'page')} for line in lines]
        if not all(text(line['text']) and text(line['page']) and line['page'].startswith('Page:')
                   and isinstance(line['annotations'], list) and all(map(text, line['annotations']))
                   for line in excerpt):
            parser.exit(1, f'{slug}: invalid text, annotations or facsimile page.\n')
        anchor = hashlib.sha256(json.dumps(excerpt, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
        if anchor != SOURCE_ANCHORS[slug]:
            parser.exit(1, f'{slug}: source changed. Review the excerpt and page anchors before rebuilding.\n')
        records.append({'id': 'overseas-south-' + slug, 'title': {'zh': zh, 'en': en},
                        'note': {'zh': note_zh, 'en': note_en},
                        'lines': excerpt})
    output = json.dumps({'revision': volume['revision_url'], 'records': records}, ensure_ascii=False, indent=2) + '\n'
    if args.check:
        if OUTPUT.read_text(encoding='utf-8') != output:
            parser.exit(1, 'Published Overseas South excerpts are out of date.\n')
    else:
        OUTPUT.write_text(output, encoding='utf-8', newline='\n')
    print(f'Overseas South: {len(records)} excerpts from the fixed transcription')


if __name__ == '__main__':
    main()
