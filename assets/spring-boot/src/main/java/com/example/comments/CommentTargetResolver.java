package com.example.comments;

public interface CommentTargetResolver {
    void assertTargetExists(Long targetId);

    default void afterCommentCreated(ReusableComment comment) {}
}
