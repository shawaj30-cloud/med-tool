# Content Repository

This folder is the **first source of truth** for study content in Med Study Tool.

## How to use it

1. **Start here** — Before generating study aids, OSCE cases, or calendar recommendations for a topic, read the matching file under `content/<specialty>/topics/`.
2. **Primary sources** — Each topic links to local reference documents (e.g. Med Ed pre-reading PDFs). Those documents outrank external research.
3. **Structured notes** — `overview.md` files capture high-yield facts extracted from primary sources. Fill these in as you study.
4. **External research** — Only supplement from Claude/UWorld/OME when this repository lacks detail. Mark supplemental facts in overview notes with `[external]`.

## Structure

```
content/
  README.md                 ← this file
  obgyn/
    README.md               ← specialty guide
    index.json              ← machine-readable topic catalog
    topics/
      <topic-slug>/
        meta.json           ← links, tags, category
        overview.md         ← canonical structured notes (edit as you study)
```

## Adding a new specialty

1. Create `content/<specialty>/` with `README.md` and `index.json`
2. Add topics under `topics/<slug>/` with `meta.json` + `overview.md`
3. Register the specialty in `src/lib/content-repository.ts`
