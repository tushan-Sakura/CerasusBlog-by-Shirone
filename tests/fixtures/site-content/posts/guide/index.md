---
title: "Shirone Authoring & Usage Guide"
published: 2026-08-26
updated: 2026-08-26
pinned: true
description: "A comprehensive guide to post authoring, frontmatter schema, Markdown extensions, encryption, and media in Shirone."
image: "/assets/projects/shirone.webp"
tags: ["Shirone", "Guide", "Markdown", "M3E", "Blogging"]
category: Guides
draft: false
---

Welcome to **Shirone** (白音) — an expressive, anime-inspired blog theme crafted around **Astro 7**, **Svelte 5**, and the **Material 3 Expressive (M3E)** design system.

This guide walks you through post creation, frontmatter specifications, directory structure, and the full suite of built-in Markdown and MDX extensions.

:::tip
Shirone renders content server-side first (SSR-first). When navigating within the site, Swup seamlessly swaps the main container while preserving the outer application shell and continuous music playback.
:::

---

## 1. Creating a New Post

You can quickly scaffold a new post with standard frontmatter using the built-in CLI command:

```bash
# Create a single-file post
pnpm new-post my-first-post

# Or create a post in a sub-directory
pnpm new-post guides/getting-started
```

The newly created file will be placed in `src/content/posts/`.

---

## 2. Frontmatter Specification

Every Markdown (`.md`) or MDX (`.mdx`) post starts with a YAML frontmatter block defining its metadata.

### Example

```yaml
---
title: "Exploring Material 3 Expressive Design"
published: 2026-08-26
updated: 2026-08-27
publishedAt: 2026-08-26T10:00:00+08:00
updatedAt: 2026-08-27T09:30:00+08:00
pinned: true
description: "A deep dive into dynamic HCT color science and fluid transitions in Shirone."
image: "./cover.webp"
tags: [M3E, Design, Frontend]
category: Guides
draft: false
comment: true
---
```

### Supported Frontmatter Fields

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `title` | `string` | **Yes** | The main title of the post. |
| `published` | `Date` | **Yes** | Publication date in `YYYY-MM-DD` format. |
| `publishedAt` | `Date` | No | Precise publication instant used to order posts published on the same day. |
| `updated` | `Date` | No | Last updated date. |
| `updatedAt` | `Date` | No | Precise update instant used by feeds and machine-readable metadata. |
| `pinned` | `boolean` | No | Pin the post to the top of article lists. |
| `description` | `string` | No | Post summary displayed in article cards and metadata. |
| `image` | `string` | No | Cover image path. |
| `tags` | `string[]` | No | Array of tag names. |
| `category` | `string` | No | Primary category name. |
| `draft` | `boolean` | No | Mark as draft. |
| `comment` | `boolean` | No | Toggle the comment section for this post. |
| `lang` | `string` | No | Language code if different from the site default. |

---

## 3. Post Encryption

Shirone provides client-side post encryption. This is a static password gate, not server-side access control.

```yaml
---
title: "Private Research Notes"
published: 2026-08-26
encrypted: true
password: "your-secret-passphrase"
passwordHint: "Favorite anime character"
hideHomeContent: true
---
```

---

## 4. Organizing Post Files

Shirone supports both folder-based co-location and single-file layouts.

### Folder Structure

```text
src/content/posts/
├── my-great-post/
│   ├── index.md
│   ├── cover.webp
│   └── diagram.png
```

### Single-File Structure

```text
src/content/posts/
├── hello-world.md
└── quick-thoughts.md
```

---

## 5. Rich Markdown & MDX Extensions

### 5.1 Admonitions

:::warning
Use warning containers to signal potential pitfalls or breaking changes.
:::

### 5.2 GitHub Repository Cards

::github{repo="LyraVoid/Shirone"}

### 5.3 Expressive Code Blocks

```typescript title="src/utils/theme.ts" {2,4-5}
import { argbFromHex, themeFromSourceColor } from "@material/material-color-utilities";

const theme = themeFromSourceColor(argbFromHex("#f472b6"));
console.log("Primary color token:", theme.schemes.light.primary);
```

### 5.4 Mathematical Typesetting

- **Inline math**: $E = mc^2$ or Euler's formula $e^{i\pi} + 1 = 0$.

$$
\int_{-\infty}^{\infty} e^{-x^2} \, dx = \sqrt{\pi}
$$

### 5.5 Mermaid Diagrams

```mermaid
sequenceDiagram
    autonumber
    actor Visitor as Visitor
    participant Page as Shirone Page
    participant Swup as Swup Container
    participant Audio as Persistent Shell

    Visitor->>Page: Click Navigation Link
    Page->>Swup: Trigger Seamless Transition
    Swup->>Page: Replace #swup-container
    Note over Audio: Background music plays continuously
    Page-->>Visitor: New Page Rendered
```

### 5.6 Image Galleries

![Cover preview](/assets/projects/shirone.webp)

---

## 6. Next Steps

- **Site Configuration**: Learn about global settings in `src/config/siteConfig.ts`.
- **Design Tokens**: Explore tokens and palettes in `DESIGN.md`.
- **Feedback**: Share ideas and questions on [GitHub Issues](https://github.com/LyraVoid/Shirone/issues).
