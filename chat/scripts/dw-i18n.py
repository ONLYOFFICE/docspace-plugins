# Copies the named strings of Digital Workspace's translation tables into a plugin's src/i18n.json, every language.
# usage: dw-i18n.py <dw i18n dir> <out json> section:key[=alias] ...
import json, os, sys
src, out, specs = sys.argv[1], sys.argv[2], sys.argv[3:]
pairs = []
for s in specs:
    section, rest = s.split(':', 1)
    key, _, alias = rest.partition('=')
    pairs.append((section, key, alias or key))
tables = {}
for f in sorted(os.listdir(src)):
    if not f.endswith('.json'):
        continue
    lang = f[:-5]
    data = json.load(open(os.path.join(src, f), encoding='utf-8'))
    row = {}
    for section, key, alias in pairs:
        value = data.get(section, {}).get(key)
        if value:
            row[alias] = value
    tables[lang] = row
missing = [a for _, _, a in pairs if a not in tables['en']]
if missing:
    sys.exit(f'English lacks: {missing}')
json.dump(tables, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
print(out, len(tables), 'languages,', len(pairs), 'keys')
