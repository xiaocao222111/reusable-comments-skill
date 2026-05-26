# Reusable Comment Implementation Notes

## Reference Source Files

When working in `/Users/jojo/jojo-learning`, these files provide concrete source patterns:

- Frontend components: `frontend/src/components/Comments/CommentSection.tsx`, `SubmissionCommentSection.tsx`, `ActivityVideoCommentSection.tsx`
- Frontend editor/styles: `frontend/src/components/Comments/RichTextEditor.tsx`, `RichTextEditor.css`, `CommentSection.css`
- Frontend services/types: `frontend/src/services/commentService.ts`, `submissionCommentService.ts`, `activityVideoCommentService.ts`, `frontend/src/types/comment.ts`
- Backend controller/service/entity: `backend/src/main/java/com/jojo/learning/controller/CommentController.java`, `service/impl/CommentServiceImpl.java`, `entity/Comment.java`
- Backend helpers: `backend/src/main/java/com/jojo/learning/service/CommentHelperService.java`, `repository/CommentRepository.java`, `dto/CommentDTO.java`

## Bundled Templates

This skill includes direct-use templates:

- `assets/react-antd/src/ReusableCommentSection.tsx`: React component using Ant Design, an injected API adapter, optional image upload, nested replies, reply expand/collapse, emoji insertion, image preview, and permissioned deletion.
- `assets/react-antd/src/types.ts`: reusable frontend contracts.
- `assets/react-antd/src/ReusableCommentSection.css`: portable styles.
- `assets/spring-boot/src/main/java/com/example/comments`: Spring Boot/JPA backend module.
- `scripts/install_template.py`: safe copy script that refuses to overwrite existing files.

Example copy commands:

```bash
/Users/jojo/.codex/skills/reusable-comments/scripts/install_template.py react-antd ./src/components/comments
/Users/jojo/.codex/skills/reusable-comments/scripts/install_template.py spring-boot ./src/main/java/com/acme/comments
```

After copying the Spring Boot template, replace `package com.example.comments;` with the host package and ensure component scanning can find it.

## Existing Variants

`CommentSection` is course-bound and includes instructor highlighting, target comment lookup, image preview, nested replies, deletion, count callbacks, and notification-target behavior.

`SubmissionCommentSection` is submission-bound and adds pagination plus assignment review cache invalidation after changes.

`ActivityVideoCommentSection` is video-bound and uses an Axios-style service that returns raw data instead of the common `ApiResponse<T>` wrapper.

When adapting a generic implementation, treat those as adapters around the same model rather than three unrelated components.

## Backend Pattern

Entity fields:

- `id`
- `content` as `MEDIUMTEXT` or equivalent
- target relation or plain `target_id`
- `user` relation plus optional denormalized `user_id`
- `parent` self relation
- `is_deleted` and optional `is_active`
- `created_at`, `updated_at`

Repository queries:

- top-level comments by target id: `parent IS NULL`, not deleted, order by `createdAt DESC`
- replies by parent id: not deleted, order by `createdAt ASC`
- count by target id and not deleted
- optional user comment page
- optional batch counts if target lists display comment totals

Service rules:

- Count `<img>` tags before save and reject if over the configured max.
- Validate target exists, user exists, and parent exists.
- If replying, ensure parent target matches the request target.
- Convert to DTO with author display name, avatar, role, parent author metadata, nested replies, and `replyCount`.
- On recursive hard delete, delete descendants before the parent and remove uploaded files referenced by image URLs.
- On create, send notification to the parent author for replies or target owner for top-level comments, skipping self notifications.

## Frontend Pattern

Reusable component props should usually include:

```ts
interface ReusableCommentSectionProps<TComment> {
  targetId: number;
  service: {
    createComment(input: { targetId: number; content: string; parentId?: number | null }): Promise<unknown>;
    getComments(targetId: number, page?: number, size?: number): Promise<{ content: TComment[]; totalElements: number }>;
    getCommentReplies(commentId: number, page?: number, size?: number): Promise<{ content: TComment[] }>;
    getCommentById?(commentId: number): Promise<TComment>;
    deleteComment(commentId: number): Promise<unknown>;
    countComments?(targetId: number): Promise<number>;
  };
  onCommentCountChange?: (count: number) => void;
  notificationTargetCommentId?: number;
}
```

Keep these behaviors:

- `replyingTo` stores the active parent comment id.
- Main and reply editors use `RichTextEditor` refs so the caller can clear/focus after submit.
- Rendered rich text uses sanitized or trusted server content according to host policy; if using `dangerouslySetInnerHTML`, pair it with a backend sanitizer or a frontend sanitizer such as DOMPurify.
- Image preview should collect images from the current comment tree, compare by full URL and path fallback, then open Ant Design `Image.PreviewGroup` or host equivalent.
- Image upload should provide immediate feedback before publish. If the editor is a `TextArea`, render pending image thumbnails outside the text box because `<img>` tags are not visible as rich content there.
- Production upload adapters should return stable file URLs from backend storage. Do not persist `blob:` URLs; use `data:image/...` only for local demos without a backend.
- Emoji insertion should be configurable through `emojiList` rather than hard-coded to a single product's tone.
- Reply threads should default to a short preview (`initialReplyLimit`) and expose expand/collapse controls for longer discussions.
- After create/delete, reload comments or update the affected branch and refresh count.
- Demo seed comments should be written as if a real end user will read them. Prefer "上传规则、删除规则、数量更新都可以按页面替换" over internal phrasing such as "都留成注入点".

## Implementation Checklist

1. Decide whether the host project needs a single polymorphic comment module or separate domain modules.
2. Create the data model and migration before frontend work.
3. Implement create/list/replies/detail/delete/count endpoints.
4. Add tests for parent-target mismatch, unauthorized delete, image limit, reply ordering, and count accuracy.
5. Create the frontend service adapter matching the host HTTP wrapper.
6. Reuse or adapt the shared `CommentItem`, `CommentSection`, rich-text editor, and CSS tokens.
7. Replace domain-specific labels, mentor/instructor badges, notifications, and cache invalidation with injected hooks.
8. Verify with at least one target page and one reply chain containing images.

## Minimal Frontend Wiring

```tsx
import { ReusableCommentSection, type CommentApi } from './comments';

const api: CommentApi = {
  async createComment(input) {
    return http.post('/api/comments', input).then((res) => res.data);
  },
  async getComments(targetId, page = 0, size = 10) {
    return http.get(`/api/comments/target/${targetId}`, { params: { page, size } }).then((res) => res.data);
  },
  async getCommentReplies(commentId, page = 0, size = 100) {
    return http.get(`/api/comments/${commentId}/replies`, { params: { page, size } }).then((res) => res.data);
  },
  async deleteComment(commentId) {
    await http.delete(`/api/comments/${commentId}`);
  },
};

<ReusableCommentSection
  targetId={courseId}
  api={api}
  currentUser={{ id: user.id, name: user.realName, avatar: user.avatarUrl, role: user.role }}
/>;
```

## Minimal Backend Beans

```java
@Component
class MyCommentCurrentUserProvider implements CommentCurrentUserProvider {
    public CommentUser currentUser() {
        User user = SecurityContext.currentUser();
        return new CommentUser(user.getId(), user.getDisplayName(), user.getAvatarUrl(), user.getRole());
    }
}

@Component
class MyCommentTargetResolver implements CommentTargetResolver {
    public void assertTargetExists(Long targetId) {
        if (!courseRepository.existsById(targetId)) {
            throw new IllegalArgumentException("目标不存在");
        }
    }
}
```
