# 通用评论功能 Skill 使用说明

这个 skill 用来帮助各个项目快速接入通用评论模块，包括评论、回复、富文本图片、图片预览、评论计数和权限删除等功能。

## 包含内容

```text
reusable-comments/
├── SKILL.md
├── assets/
│   ├── react-antd/       # React + Ant Design 前端模板
│   └── spring-boot/      # Spring Boot + JPA 后端模板
├── scripts/
│   └── install_template.py
└── references/
    └── implementation-notes.md
```

## 快速复制模板

复制前端模板：

```bash
/Users/jojo/.codex/skills/reusable-comments/scripts/install_template.py react-antd ./src/components/comments
```

复制后端模板：

```bash
/Users/jojo/.codex/skills/reusable-comments/scripts/install_template.py spring-boot ./src/main/java/com/acme/comments
```

同时复制前后端模板：

```bash
/Users/jojo/.codex/skills/reusable-comments/scripts/install_template.py all ./comment-templates
```

脚本不会覆盖已存在文件。如果目标目录里已经有同名文件，会直接停止，避免误伤现有代码。

## 前端接入

前端模板位于：

```text
assets/react-antd/src
```

核心组件：

```tsx
ReusableCommentSection
```

接入时需要提供：

- `targetId`：评论所属对象 ID，例如课程 ID、文章 ID、视频 ID。
- `api`：评论接口适配器。
- `currentUser`：当前登录用户。
- `uploadImage`：可选，评论图片上传方法。
- `buildFileUrl`：可选，用于把后端返回的图片路径转换成可访问 URL。
- `canDelete`：可选，自定义删除权限。
- `emojiList`：可选，自定义表情面板内容。
- `initialReplyLimit`：可选，每条评论默认展示的回复数量，默认展示 2 条，其余可展开。

示例：

```tsx
import { ReusableCommentSection, type CommentApi } from './comments';

const commentApi: CommentApi = {
  async createComment(input) {
    return http.post('/api/comments', input).then((res) => res.data);
  },
  async getComments(targetId, page = 0, size = 10) {
    return http
      .get(`/api/comments/target/${targetId}`, {
        params: { page, size },
      })
      .then((res) => res.data);
  },
  async getCommentReplies(commentId, page = 0, size = 100) {
    return http
      .get(`/api/comments/${commentId}/replies`, {
        params: { page, size },
      })
      .then((res) => res.data);
  },
  async deleteComment(commentId) {
    await http.delete(`/api/comments/${commentId}`);
  },
  async countComments(targetId) {
    return http
      .get(`/api/comments/target/${targetId}/count`)
      .then((res) => res.data);
  },
};

export function CourseComments({ courseId, user }) {
  return (
    <ReusableCommentSection
      targetId={courseId}
      api={commentApi}
      currentUser={{
        id: user.id,
        name: user.realName || user.username,
        avatar: user.avatarUrl,
        role: user.role,
      }}
      onCommentCountChange={(count) => {
        console.log('评论数变化:', count);
      }}
      uploadImage={async (file) => {
        const form = new FormData();
        form.append('file', file);
        const res = await http.post('/api/files', form);
        return res.data.url;
      }}
      initialReplyLimit={2}
      emojiList={['😀', '😂', '👍', '🎉', '🙏', '🔥']}
    />
  );
}
```

## 后端接入

后端模板位于：

```text
assets/spring-boot/src/main/java/com/example/comments
```

复制后需要先把包名：

```java
package com.example.comments;
```

替换成目标工程自己的包名，例如：

```java
package com.acme.comments;
```

模板提供以下接口：

- `POST /api/comments`：创建评论或回复。
- `GET /api/comments/target/{targetId}`：获取目标对象的顶级评论列表。
- `GET /api/comments/{commentId}/replies`：获取某条评论的回复列表。
- `GET /api/comments/{commentId}`：获取评论详情。
- `DELETE /api/comments/{commentId}`：删除评论。
- `GET /api/comments/target/{targetId}/count`：统计评论数。

## 必须实现的后端 Bean

### 当前用户提供器

用于从登录态、JWT、Session 或 Spring Security 中获取当前用户。

```java
@Component
class MyCommentCurrentUserProvider implements CommentCurrentUserProvider {
    @Override
    public CommentUser currentUser() {
        User user = SecurityContext.currentUser();
        return new CommentUser(
                user.getId(),
                user.getDisplayName(),
                user.getAvatarUrl(),
                user.getRole()
        );
    }
}
```

### 目标对象校验器

用于确认评论所属对象存在，例如课程、文章、视频、工单等。

```java
@Component
class MyCommentTargetResolver implements CommentTargetResolver {
    @Override
    public void assertTargetExists(Long targetId) {
        if (!courseRepository.existsById(targetId)) {
            throw new IllegalArgumentException("课程不存在");
        }
    }

    @Override
    public void afterCommentCreated(ReusableComment comment) {
        // 可选：发送通知、刷新统计、写入动态等
    }
}
```

### 图片清理器

可选。删除评论时，如果需要同步删除评论内容中的图片文件，可以实现它。

```java
@Component
class MyCommentImageCleaner implements CommentImageCleaner {
    @Override
    public void deleteImagesReferencedBy(String htmlContent) {
        // 从 htmlContent 中解析图片地址，然后调用文件服务删除
    }
}
```

## 数据模型

后端模板默认使用一张通用评论表：

```text
reusable_comments
```

核心字段：

- `target_id`：评论对象 ID。
- `content`：富文本评论内容。
- `user_id`、`user_name`、`user_avatar`、`user_role`：评论者信息。
- `parent_id`：父评论 ID，用于回复。
- `is_deleted`：删除标记。
- `created_at`、`updated_at`：时间字段。

如果业务需要隔离不同对象，可以在项目内自行扩展类型字段、独立接口或独立评论表。

## 默认能力

模板默认支持：

- 一级评论。
- 多级回复。
- 顶级评论分页。
- 回复按时间正序展示。
- 顶级评论按时间倒序展示。
- 评论图片上传入口。
- 评论图片点击预览。
- 表情面板，点击后插入到评论内容。
- 回复默认折叠，超过默认数量后显示“展开/收起回复”。
- 评论数回调。
- 作者删除自己的评论。
- 最多 3 张图片限制。
- 父评论和目标对象一致性校验。

## 推荐验证清单

接入后至少验证这些场景：

- 未登录用户不能发表评论。
- 登录用户可以发布一级评论。
- 登录用户可以回复评论。
- 回复不能挂到其他目标对象的评论下面。
- 作者可以删除自己的评论。
- 非作者不能删除别人的评论。
- 删除父评论时，子回复处理符合预期。
- 评论数在发布和删除后会更新。
- 评论内容里的图片可以正常展示和预览。
- 超过图片数量限制时会被拦截。
- 目标对象不存在时不能创建评论。

## 使用 Codex 时的推荐提示词

```text
Use $reusable-comments to add a reusable comment feature to this project.
Please copy the matching template, adapt it to the current frontend/backend stack,
wire authentication and target validation, then verify create/reply/delete/count behavior.
```

中文也可以：

```text
请使用 $reusable-comments 给这个工程接入通用评论功能。
复制合适的前后端模板，适配当前项目的认证、HTTP 请求、目标对象校验和图片上传，
并验证发布评论、回复、删除、计数和图片预览。
```
