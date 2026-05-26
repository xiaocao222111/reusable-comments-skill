package com.example.comments;

public interface CommentCurrentUserProvider {
    CommentUser currentUser();

    record CommentUser(Long id, String name, String avatar, String role) {}
}

