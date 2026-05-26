---
name: reusable-comments
description: Use this skill when implementing, adapting, or reviewing a reusable comment module for projects that need rich-text comments, threaded replies, pagination, image upload/preview, permissioned deletion, comment counts, emoji insertion, collapsed replies, and optional notifications across React/Ant Design frontends and Spring Boot backends.
---

# Reusable Comments

## Overview

Use this skill to add a reusable comment module to a project. It includes:

- React/Ant Design frontend templates in `assets/react-antd/src`.
- Spring Boot/JPA backend templates in `assets/spring-boot/src/main/java/com/example/comments`.
- A safe copy script at `scripts/install_template.py`.
- Detailed implementation notes in `references/implementation-notes.md`.

Keep `README.md` for human-facing usage instructions.

## Quick Start

Copy templates into a host project:

```bash
/Users/jojo/.codex/skills/reusable-comments/scripts/install_template.py react-antd /path/to/project/src/components/comments
/Users/jojo/.codex/skills/reusable-comments/scripts/install_template.py spring-boot /path/to/project/backend/src/main/java/com/example/comments
```

Use `all` instead of `react-antd` or `spring-boot` to copy both template sets.

After copying:

- Frontend: wire `ReusableCommentSection` with the host HTTP adapter, current user, and optional image uploader.
- Backend: implement `CommentCurrentUserProvider`, `CommentTargetResolver`, and optionally `CommentImageCleaner`.
- Java: rename `package com.example.comments;` to the host package.

## Contract

Use `targetId` for reusable comment ownership by default. Do not add domain/type separation unless the host project explicitly needs it; projects that need separation can extend the contract with their own type field, route, or table strategy.

```ts
interface ReusableComment {
  id: number;
  content: string;
  targetId: number;
  userId: number;
  userName: string;
  userAvatar?: string | null;
  userRole?: string | null;
  parentId?: number | null;
  parentUserName?: string | null;
  parentUserAvatar?: string | null;
  createdAt: string;
  updatedAt: string;
  replies?: ReusableComment[];
  replyCount?: number;
}
```

Expose these operations through either the included backend template or a host-specific adapter:

- `POST /comments` with `{ targetId, content, parentId? }`
- `GET /comments/target/{targetId}?page=0&size=10`
- `GET /comments/{commentId}/replies?page=0&size=10`
- `GET /comments/{commentId}`
- `DELETE /comments/{commentId}`
- Optional `GET /comments/target/{targetId}/count`

## Implementation Rules

- Authenticate create/delete server-side; never trust `userId` from the client.
- Validate target existence, parent existence, and parent-target match before creating replies.
- Store rich text as long text and validate empty content after stripping HTML.
- Limit embedded images; the template defaults to 3 images.
- Return top-level comments newest first and replies oldest first.
- Keep deletion rules explicit: author-only by default, with admin/moderator rules only if required.
- Keep notifications and other side effects non-blocking.
- Keep the frontend target-agnostic: pass `targetId`, `api`, `currentUser`, and optional hooks.
- Keep image URLs normalized before rendering and previewing.
- Keep emoji insertion configurable through `emojiList`.
- Keep reply folding configurable through `initialReplyLimit`.
- Keep comment counts synced through `countComments` when available, otherwise page metadata.
- Write demo comments in user-facing language; avoid internal implementation terms.

Read `references/implementation-notes.md` when you need source mappings, backend query patterns, rich text/image details, notification behavior, or migration checklists.

## Verify

Verify at least:

- Create top-level comment.
- Reply to a comment.
- Expand/collapse long reply threads.
- Insert emoji.
- Upload and preview images.
- Delete as author and reject unauthorized delete.
- Reject missing targets and parent-target mismatches.
- Keep comment counts correct after create/delete.
