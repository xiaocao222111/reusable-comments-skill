package com.example.comments;

import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/comments")
public class ReusableCommentController {
    private final ReusableCommentService service;

    public ReusableCommentController(ReusableCommentService service) {
        this.service = service;
    }

    @PostMapping
    public ReusableCommentDto.Response create(@Valid @RequestBody ReusableCommentDto.CreateRequest request) {
        return service.create(request);
    }

    @GetMapping("/target/{targetId}")
    public ReusableCommentDto.PageResponse list(
            @PathVariable Long targetId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return service.list(targetId, PageRequest.of(page, size));
    }

    @GetMapping("/{commentId}/replies")
    public ReusableCommentDto.PageResponse replies(
            @PathVariable Long commentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size) {
        return service.replies(commentId, PageRequest.of(page, size));
    }

    @GetMapping("/{commentId}")
    public ReusableCommentDto.Response get(@PathVariable Long commentId) {
        return service.get(commentId);
    }

    @DeleteMapping("/{commentId}")
    public void delete(@PathVariable Long commentId) {
        service.delete(commentId);
    }

    @GetMapping("/target/{targetId}/count")
    public long count(@PathVariable Long targetId) {
        return service.count(targetId);
    }
}
