"""Shared helpers for the batch-2 journal posts (same format as scripts/blog/batch1.py)."""

REV = '11 December 2026'
IMG = '/blog/images'
AUTHOR = 'KiwiTeach Editorial'


def c(*ns):
    """Numbered citation links to the post's Sources list."""
    return ''.join(f'<sup><a href="#source-{n}">[{n}]</a></sup>' for n in ns)


def fig(slug, file, alt, caption, w, h, store):
    src = f'{IMG}/{slug}/{file}'
    store.append(dict(src=src, alt=alt, caption=caption, width=w, height=h))
    return (
        f'<figure class="post-figure"><img src="{src}" alt="{alt}" width="{w}" height="{h}" '
        f'loading="lazy" decoding="async"><figcaption>{caption}</figcaption></figure>'
    )


def cover(slug, alt):
    return dict(
        cover_image_url=f'{IMG}/{slug}/cover.jpg',
        og_image_url=f'{IMG}/{slug}/cover.jpg',
        cover_alt=alt,
    )


def post(*, id, slug, title, excerpt, category, published_at, meta_title, meta_description,
         keywords, faqs, content, sources, images, cover_alt):
    """Build one post dict with keys in the same order as batch 1."""
    return dict(
        id=id, slug=slug, title=title, excerpt=excerpt, category=category,
        author_name=AUTHOR, published_at=published_at, reviewed_at=REV,
        meta_title=meta_title, meta_description=meta_description, keywords=keywords,
        faqs=[dict(question=q, answer=a) for q, a in faqs],
        content=content.strip(), sources=sources, images=images, **cover(slug, cover_alt),
    )


# Sources used by more than one post -------------------------------------------------------------
NCF_FS = dict(
    title='National Curriculum Framework for Foundational Stage 2022',
    publisher='National Council of Educational Research and Training (NCERT)',
    url='https://ncert.nic.in/pdf/NCF_for_Foundational_Stage_20_October_2022.pdf',
)
OFSTED_EIF = dict(
    title='Education inspection framework: overview of research (updated references, February 2021)',
    publisher='Ofsted, Government of the United Kingdom',
    url='https://assets.publishing.service.gov.uk/media/6034be17d3bf7f265dbbe2ef/Research_for_EIF_framework_updated_references_22_Feb_2021.pdf',
)
CBSE_DATESHEET_2027 = dict(
    title='Date Sheet for Class X and Class XII Board Examinations, 2027 (circular and date sheets)',
    publisher='Central Board of Secondary Education',
    date='6 November 2026',
    url='https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf',
)
GP6_CH5 = dict(
    title='Ganita Prakash, Grade 6, Chapter 5: Prime Time (reprint 2026-27)',
    publisher='NCERT',
    url='https://ncert.nic.in/textbook/pdf/fegp105.pdf',
)
