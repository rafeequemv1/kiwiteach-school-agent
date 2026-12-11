"""Add the batch-2 journal posts to apps/site/src/features/blog/editorialPosts.json.

Usage (from the repo root):  python3 scripts/blog/batch2/build.py
Posts already in the file with the same id are replaced; other posts are kept as they are.
Figures are drawn by scripts/blog/batch2/figures.py.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

import classroom_games  # noqa: E402
import guide_crossword  # noqa: E402
import guide_flashcards  # noqa: E402
import learning_corners  # noqa: E402
import place_value  # noqa: E402
import prime_numbers  # noqa: E402
import revision_timetable  # noqa: E402
import science_day  # noqa: E402

NEW = [m.POST for m in (learning_corners, science_day, classroom_games, place_value,
                        revision_timetable, prime_numbers, guide_flashcards, guide_crossword)]
PATH = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'site', 'src',
                    'features', 'blog', 'editorialPosts.json')

posts = json.load(open(PATH, encoding='utf-8'))
ids = {p['id'] for p in NEW}
posts = [p for p in posts if p['id'] not in ids] + NEW
for p in NEW:
    n = len(p['sources'])
    for i in range(1, n + 2):
        cited = f'href="#source-{i}"' in p['content']
        assert cited == (i <= n), f'{p["slug"]}: source {i} cited={cited} but has {n} sources'
with open(PATH, 'w', encoding='utf-8') as f:
    json.dump(posts, f, ensure_ascii=False, indent=2)
    f.write('\n')
print(len(posts), 'posts in', os.path.normpath(PATH))
