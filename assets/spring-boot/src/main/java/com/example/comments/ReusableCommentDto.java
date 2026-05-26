package com.example.comments;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.List;

public class ReusableCommentDto {
    public record CreateRequest(
            @NotNull Long targetId,
            @NotBlank String content,
            Long parentId
    ) {}

    public record Response(
            Long id,
            Long targetId,
            String content,
            Long userId,
            String userName,
            String userAvatar,
            String userRole,
            Long parentId,
            String parentUserName,
            String parentUserAvatar,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            List<Response> replies,
            int replyCount
    ) {}

    public record PageResponse(
            List<Response> content,
            long totalElements,
            int totalPages,
            int currentPage,
            int pageSize,
            boolean hasNext,
            boolean hasPrevious
    ) {}
}
