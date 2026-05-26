package com.example.comments;

public interface CommentImageCleaner {
    default void deleteImagesReferencedBy(String htmlContent) {}
}

