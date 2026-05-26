package com.example.comments;

import java.util.List;
import java.util.regex.Pattern;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReusableCommentService {
    private static final int MAX_IMAGES = 3;
    private static final Pattern IMG_TAG = Pattern.compile("<img\\b", Pattern.CASE_INSENSITIVE);

    private final ReusableCommentRepository repository;
    private final CommentCurrentUserProvider currentUserProvider;
    private final CommentTargetResolver targetResolver;
    private final CommentImageCleaner imageCleaner;

    public ReusableCommentService(
            ReusableCommentRepository repository,
            CommentCurrentUserProvider currentUserProvider,
            CommentTargetResolver targetResolver,
            CommentImageCleaner imageCleaner) {
        this.repository = repository;
        this.currentUserProvider = currentUserProvider;
        this.targetResolver = targetResolver;
        this.imageCleaner = imageCleaner;
    }

    @Transactional
    public ReusableCommentDto.Response create(ReusableCommentDto.CreateRequest request) {
        targetResolver.assertTargetExists(request.targetId());
        if (IMG_TAG.matcher(request.content()).results().count() > MAX_IMAGES) {
            throw new IllegalArgumentException("评论中最多只能包含 " + MAX_IMAGES + " 张图片");
        }

        ReusableComment parent = null;
        if (request.parentId() != null) {
            parent = repository.findById(request.parentId())
                    .orElseThrow(() -> new IllegalArgumentException("父评论不存在"));
            if (!parent.getTargetId().equals(request.targetId())) {
                throw new IllegalArgumentException("父评论不属于当前目标对象");
            }
        }

        CommentCurrentUserProvider.CommentUser user = currentUserProvider.currentUser();
        ReusableComment comment = new ReusableComment();
        comment.setTargetId(request.targetId());
        comment.setContent(request.content());
        comment.setParent(parent);
        comment.setUserId(user.id());
        comment.setUserName(user.name());
        comment.setUserAvatar(user.avatar());
        comment.setUserRole(user.role());

        ReusableComment saved = repository.save(comment);
        targetResolver.afterCommentCreated(saved);
        return toResponse(saved, true);
    }

    @Transactional(readOnly = true)
    public ReusableCommentDto.PageResponse list(Long targetId, Pageable pageable) {
        Page<ReusableComment> page = repository.findByTargetIdAndParentIsNullAndDeletedFalseOrderByCreatedAtDesc(
                targetId, pageable);
        List<ReusableCommentDto.Response> content = page.getContent().stream()
                .map(comment -> toResponse(comment, true))
                .toList();
        return new ReusableCommentDto.PageResponse(
                content,
                page.getTotalElements(),
                page.getTotalPages(),
                page.getNumber(),
                page.getSize(),
                page.hasNext(),
                page.hasPrevious());
    }

    @Transactional(readOnly = true)
    public ReusableCommentDto.PageResponse replies(Long parentId, Pageable pageable) {
        List<ReusableCommentDto.Response> content = repository.findByParentIdAndDeletedFalseOrderByCreatedAtAsc(parentId)
                .stream()
                .map(comment -> toResponse(comment, true))
                .toList();
        return new ReusableCommentDto.PageResponse(content, content.size(), 1, 0, content.size(), false, false);
    }

    @Transactional(readOnly = true)
    public ReusableCommentDto.Response get(Long id) {
        return toResponse(repository.findById(id)
                .filter(comment -> !comment.isDeleted())
                .orElseThrow(() -> new IllegalArgumentException("评论不存在或已删除")), true);
    }

    @Transactional
    public void delete(Long id) {
        ReusableComment comment = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("评论不存在"));
        Long currentUserId = currentUserProvider.currentUser().id();
        if (!comment.getUserId().equals(currentUserId)) {
            throw new IllegalArgumentException("无权限删除此评论");
        }
        deleteRecursively(comment);
    }

    @Transactional(readOnly = true)
    public long count(Long targetId) {
        return repository.countByTargetIdAndDeletedFalse(targetId);
    }

    private void deleteRecursively(ReusableComment comment) {
        repository.findByParentIdAndDeletedFalseOrderByCreatedAtAsc(comment.getId()).forEach(this::deleteRecursively);
        imageCleaner.deleteImagesReferencedBy(comment.getContent());
        repository.delete(comment);
    }

    private ReusableCommentDto.Response toResponse(ReusableComment comment, boolean includeReplies) {
        List<ReusableCommentDto.Response> replies = includeReplies
                ? repository.findByParentIdAndDeletedFalseOrderByCreatedAtAsc(comment.getId()).stream()
                        .map(reply -> toResponse(reply, true))
                        .toList()
                : List.of();
        int replyCount = replies.stream().mapToInt(reply -> 1 + reply.replyCount()).sum();
        ReusableComment parent = comment.getParent();
        return new ReusableCommentDto.Response(
                comment.getId(),
                comment.getTargetId(),
                comment.getContent(),
                comment.getUserId(),
                comment.getUserName(),
                comment.getUserAvatar(),
                comment.getUserRole(),
                parent == null ? null : parent.getId(),
                parent == null ? null : parent.getUserName(),
                parent == null ? null : parent.getUserAvatar(),
                comment.getCreatedAt(),
                comment.getUpdatedAt(),
                replies,
                replyCount);
    }

}
