import React, { useEffect, useMemo, useRef, useState } from 'react';
import { App, Avatar, Button, Empty, Image, Input, Popconfirm, Popover, Spin, Upload } from 'antd';
import { DeleteOutlined, MessageOutlined, PictureOutlined, SmileOutlined, UserOutlined } from '@ant-design/icons';
import type { CommentApi, CommentUser, ReusableComment } from './types';
import './ReusableCommentSection.css';

type UploadImage = (file: File) => Promise<string>;

interface Props<TComment extends ReusableComment = ReusableComment> {
  targetId: number;
  api: CommentApi<TComment>;
  currentUser?: CommentUser | null;
  pageSize?: number;
  maxImages?: number;
  initialReplyLimit?: number;
  emojiList?: string[];
  uploadImage?: UploadImage;
  buildFileUrl?: (url: string) => string;
  canDelete?: (comment: TComment, currentUser?: CommentUser | null) => boolean;
  isHighlightedAuthor?: (comment: TComment) => boolean;
  onCommentCountChange?: (count: number) => void;
}

const defaultBuildFileUrl = (url: string) => url;
const defaultEmojiList = ['😀', '😁', '😂', '🤣', '😊', '😍', '👍', '👏', '🎉', '🙏', '💪', '🔥'];

const countImages = (html: string) => (html.match(/<img\b/gi) || []).length;

const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || '--';
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

function fixImageUrls(html: string, buildFileUrl: (url: string) => string) {
  if (!html || typeof document === 'undefined') return html;
  const div = document.createElement('div');
  div.innerHTML = html;
  div.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src');
    if (src) img.setAttribute('src', buildFileUrl(src));
  });
  return div.innerHTML;
}

function CommentEditor({
  value,
  onChange,
  onSubmit,
  submitting,
  placeholder,
  uploadImage,
  maxImages,
  emojiList,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  submitting?: boolean;
  placeholder?: string;
  uploadImage?: UploadImage;
  maxImages: number;
  emojiList: string[];
}) {
  const { message } = App.useApp();
  const plainValue = value
    .replace(/<p><img[^>]*><\/p>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  const imageUrls = useMemo(() => {
    if (typeof document === 'undefined') return [];
    const div = document.createElement('div');
    div.innerHTML = value;
    return Array.from(div.querySelectorAll('img'))
      .map((img) => img.getAttribute('src'))
      .filter((src): src is string => Boolean(src));
  }, [value]);

  const handleTextChange = (next: string) => {
    const escaped = next.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    onChange(escaped.replace(/\n/g, '<br />'));
  };

  const insertEmoji = (emoji: string) => {
    onChange(`${value}${emoji}`);
  };

  return (
    <div className="rc-editor">
      <Input.TextArea
        value={plainValue}
        onChange={(event) => handleTextChange(event.target.value)}
        placeholder={placeholder}
        autoSize={{ minRows: 3, maxRows: 8 }}
      />
      {imageUrls.length > 0 && (
        <div className="rc-editor-image-list">
          {imageUrls.map((url) => (
            <img alt="待发布图片" key={url} src={url} />
          ))}
        </div>
      )}
      <div className="rc-editor-actions">
        <Popover
          trigger="click"
          placement="topLeft"
          content={
            <div className="rc-emoji-panel">
              {emojiList.map((emoji) => (
                <button
                  className="rc-emoji-button"
                  key={emoji}
                  type="button"
                  onClick={() => insertEmoji(emoji)}
                  aria-label={`插入表情 ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          }
        >
          <Button icon={<SmileOutlined />}>表情</Button>
        </Popover>
        {uploadImage && (
          <Upload
            showUploadList={false}
            beforeUpload={async (file) => {
              if (countImages(value) >= maxImages) {
                message.warning(`最多只能上传 ${maxImages} 张图片`);
                return Upload.LIST_IGNORE;
              }
              const url = await uploadImage(file);
              onChange(`${value}<p><img src="${url}" /></p>`);
              return Upload.LIST_IGNORE;
            }}
          >
            <Button icon={<PictureOutlined />}>图片</Button>
          </Upload>
        )}
        <Button type="primary" loading={submitting} onClick={onSubmit}>
          发布
        </Button>
      </div>
    </div>
  );
}

export default function ReusableCommentSection<TComment extends ReusableComment = ReusableComment>({
  targetId,
  api,
  currentUser,
  pageSize = 10,
  maxImages = 3,
  initialReplyLimit = 2,
  emojiList = defaultEmojiList,
  uploadImage,
  buildFileUrl = defaultBuildFileUrl,
  canDelete = (comment, user) => Boolean(user && comment.userId === user.id),
  isHighlightedAuthor,
  onCommentCountChange,
}: Props<TComment>) {
  const { message } = App.useApp();
  const [comments, setComments] = useState<TComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [content, setContent] = useState('');
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [expandedReplyIds, setExpandedReplyIds] = useState<Set<number>>(() => new Set());
  const rootRef = useRef<HTMLDivElement>(null);

  const allImages = useMemo(() => {
    const images: string[] = [];
    const visit = (items: TComment[]) => {
      items.forEach((item) => {
        const div = document.createElement('div');
        div.innerHTML = fixImageUrls(item.content, buildFileUrl);
        div.querySelectorAll('img').forEach((img) => images.push(img.src));
        if (item.replies?.length) visit(item.replies as TComment[]);
      });
    };
    if (typeof document !== 'undefined') visit(comments);
    return images;
  }, [comments, buildFileUrl]);

  const refreshCount = async () => {
    if (!onCommentCountChange) return;
    if (api.countComments) {
      onCommentCountChange(await api.countComments(targetId));
      return;
    }
    const page = await api.getComments(targetId, 0, 1);
    onCommentCountChange(page.totalElements);
  };

  const loadComments = async () => {
    setLoading(true);
    try {
      const page = await api.getComments(targetId, 0, pageSize);
      setComments(page.content);
      if (api.countComments && onCommentCountChange) {
        onCommentCountChange(await api.countComments(targetId));
      } else {
        onCommentCountChange?.(page.totalElements);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadComments();
  }, [targetId]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const handler = (event: Event) => {
      const img = event.target as HTMLImageElement;
      if (img.tagName !== 'IMG') return;
      const index = allImages.findIndex((url) => url === img.src);
      setPreviewImages(index >= 0 ? allImages : [img.src]);
      setPreviewIndex(index >= 0 ? index : 0);
      setPreviewOpen(true);
    };
    root.querySelectorAll('.rc-comment-text img').forEach((img) => img.addEventListener('click', handler));
    return () => root.querySelectorAll('.rc-comment-text img').forEach((img) => img.removeEventListener('click', handler));
  }, [comments, allImages]);

  const submit = async (parentId?: number | null) => {
    const nextContent = parentId ? replyContent : content;
    if (!nextContent.replace(/<[^>]+>/g, '').trim() && countImages(nextContent) === 0) {
      message.warning('请输入评论内容');
      return;
    }
    setSubmitting(true);
    try {
      await api.createComment({ targetId, content: nextContent, parentId });
      setContent('');
      setReplyContent('');
      setReplyingTo(null);
      await loadComments();
      await refreshCount();
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (commentId: number) => {
    await api.deleteComment(commentId);
    await loadComments();
    await refreshCount();
  };

  const toggleReplies = (commentId: number) => {
    setExpandedReplyIds((previous) => {
      const next = new Set(previous);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  };

  const renderItem = (comment: TComment, level = 0): React.ReactNode => {
    const replies = (comment.replies || []) as TComment[];
    const isExpanded = expandedReplyIds.has(comment.id);
    const visibleReplies = isExpanded ? replies : replies.slice(0, initialReplyLimit);
    const hiddenReplyCount = Math.max(replies.length - visibleReplies.length, 0);

    return (
      <div className={`rc-comment rc-level-${Math.min(level, 2)}`} key={comment.id}>
        <Avatar src={comment.userAvatar ? buildFileUrl(comment.userAvatar) : undefined} icon={<UserOutlined />} />
        <div className="rc-comment-main">
          <div className="rc-comment-header">
            <span className={isHighlightedAuthor?.(comment) ? 'rc-author rc-author-highlight' : 'rc-author'}>
              {comment.userName}
            </span>
            {comment.parentUserName && <span className="rc-reply-to">回复 @{comment.parentUserName}</span>}
          </div>
          <div
            className="rc-comment-text"
            dangerouslySetInnerHTML={{ __html: fixImageUrls(comment.content, buildFileUrl) }}
          />
          <div className="rc-comment-actions">
            <span>{formatDate(comment.createdAt)}</span>
            <Button type="text" size="small" icon={<MessageOutlined />} onClick={() => setReplyingTo(comment.id)}>
              回复
            </Button>
            {canDelete(comment, currentUser) && (
              <Popconfirm title="确认删除这条评论？" onConfirm={() => remove(comment.id)}>
                <Button danger type="text" size="small" icon={<DeleteOutlined />}>
                  删除
                </Button>
              </Popconfirm>
            )}
          </div>
          {replyingTo === comment.id && (
            <CommentEditor
              value={replyContent}
              onChange={setReplyContent}
              onSubmit={() => submit(comment.id)}
              submitting={submitting}
              placeholder={`回复 ${comment.userName}`}
              uploadImage={uploadImage}
              maxImages={maxImages}
              emojiList={emojiList}
            />
          )}
          {visibleReplies.map((reply) => renderItem(reply, level + 1))}
          {replies.length > initialReplyLimit && (
            <Button type="link" size="small" className="rc-reply-toggle" onClick={() => toggleReplies(comment.id)}>
              {isExpanded ? '收起回复' : `展开 ${hiddenReplyCount} 条回复`}
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="rc-section" ref={rootRef}>
      <CommentEditor
        value={content}
        onChange={setContent}
        onSubmit={() => submit(null)}
        submitting={submitting}
        placeholder="写下你的评论..."
        uploadImage={uploadImage}
        maxImages={maxImages}
        emojiList={emojiList}
      />
      <Spin spinning={loading}>
        {comments.length === 0 ? <Empty description="暂无评论" /> : comments.map((comment) => renderItem(comment))}
      </Spin>
      <div className="rc-hidden-preview">
        <Image.PreviewGroup
          preview={{ visible: previewOpen, current: previewIndex, onVisibleChange: setPreviewOpen }}
          items={previewImages}
        />
      </div>
    </section>
  );
}
