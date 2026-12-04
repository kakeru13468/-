# 輸出故事內容給出題時閱讀：python scripts/dump.py 008 009 ...
import json, sys
sys.stdout.reconfigure(encoding='utf-8')
LIM = 330
for n in sys.argv[1:]:
    d = json.load(open(f'data/stories/story{n}.json', encoding='utf-8'))
    print(f"# {n} {d['title']} {d['subtitle']} {d['prefectures']} {d['periods']} {d['themes']}")
    print('LEAD:', d['lead'].replace('\n', ''))
    for s in d['sections']:
        print('##', s['heading']); print(s['text'].replace('\n', '')[:LIM])
    print('CP:', '、'.join(c['name'] + '(' + c['status'] + ')' for c in d['culturalProperties'][:12]))
    print()
